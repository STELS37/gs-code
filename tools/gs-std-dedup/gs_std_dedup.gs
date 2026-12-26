import "std/slice.gs"

// Pure-GS zero-libc port of tools/gs-std-dedup/gs_std_dedup.c + gs_alpha_dedup.h
// Deterministic standalone ELF64 CLI binary (INTERP=0 DYN_SEC=0 NEEDED=0).
// Migrated wr32/wr64/rd32/rd64 onto std/slice.gs (--dep std/slice.gs).

// Syscall wrappers
import "std/sha256.gs"

// Arena offsets (16 MiB)
/// Return arena offset for the general scratch buffer.
fn a_scratch() -> int = 0;
/// Return arena offset for the loaded stdlib index buffer.
fn a_index_buf() -> int = 65536;
/// Return arena offset for the current source file buffer.
fn a_src_buf() -> int = 2162688;
/// Return arena offset for the flattened source buffer.
fn a_flat_buf() -> int = 4259840;
/// Return arena offset for the normalized signature buffer.
fn a_sig_buf() -> int = 6356992;
/// Return arena offset for the autofix output buffer.
fn a_af_out() -> int = 6422528;
/// Return arena offset for the SHA-256 state words.
fn a_sha_state() -> int = 8585216;
/// Return arena offset for the SHA-256 round constants.
fn a_sha_k() -> int = 8586240;
/// Return arena offset for the target file table.
fn a_files() -> int = 8586752;
/// Return arena offset for the parsed index entry table.
fn a_entries() -> int = 8590848;
/// Return arena offset for the seen-function hash table.
fn a_seen() -> int = 9115136;
/// Return arena offset for the alpha-normalized duplicate table.
fn a_alpha_seen() -> int = 10425856;
/// Return arena offset for the autofix edit list.
fn a_af_edits() -> int = 12260864;
/// Return arena offset for the autofix module import list.
fn a_af_mods() -> int = 12547584;
/// Return arena offset for the alpha-renaming parameter name buffer.
fn a_alpha_pn() -> int = 12548608;
/// Return arena offset for the extracted parameter names buffer.
fn a_pnames_buf() -> int = 12550912;
/// Return arena offset for the temporary atomic-write path buffer.
fn a_tmp_path() -> int = 12551936;
/// Return arena offset for runtime counters and flags.
fn a_cnt() -> int = 12553984;
/// Return maximum supported source buffer size in bytes.
fn max_src() -> int = 2097151;
/// Return maximum supported index buffer size in bytes.
fn max_idx() -> int = 2097151;
/// Return maximum supported normalized signature buffer size in bytes.
fn max_sig() -> int = 65535;
/// Return maximum supported autofix output buffer size in bytes.
fn max_af_out() -> int = 2162680;
/// Return maximum number of stdlib index entries.
fn max_entries() -> int = 8192;
/// Return maximum number of CLI target files.
fn max_files() -> int = 512;
/// Return maximum number of autofix edits per file.
fn max_af_edits() -> int = 128;
/// Return maximum number of autofix module imports per file.
fn max_af_mods() -> int = 64;
/// Return maximum number of parameters tracked during alpha normalization.
fn max_alpha_p() -> int = 32;

/// Rotate a 32-bit unsigned value right by the given bit count.
fn gsd18_rotr32(x:int, k:int) -> int =
  let u = x & 4294967295 in
  ((u >> k) | (u << (32 - k))) & 4294967295;

/// Open a file read-only via syscall.
effect(openat)   fn w27_sdd_fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Open or create a file for writing with truncation via syscall.
effect(openat)   fn fx_open_wf(p:int) -> int = sys_openat(0 - 100, p, 655937, 420);
/// Read bytes from a file descriptor via syscall.
effect(read)     fn w27_sdd_fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
/// Write bytes to a file descriptor via syscall.
effect(write)    fn w27_sdd_fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
/// Close a file descriptor via syscall.
effect(close)    fn w27_sdd_fx_close(fd:int) -> int = sys_close(fd);
/// Flush a file descriptor to durable storage via syscall.
effect(fsync)    fn fx_fsync(fd:int) -> int = sys_fsync(fd);
/// Atomically rename a file path via syscall.
effect(rename)   fn fx_rename(o:int, n:int) -> int = sys_rename(o, n);
/// Remove a file path via syscall.
effect(unlinkat) fn w27_sdd_fx_unlink(p:int) -> int = sys_unlinkat(0 - 100, p, 0);

// Basic memory ops
/// Load a single byte from a memory buffer at the given offset.
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

/// Read a 64-bit integer slot from the counter array.
effect(mmap) fn cget(a:int, off:int) -> int = bslice_get_u64_le(a + a_cnt(), off);

/// Write a 64-bit integer slot in the counter array.
effect(mmap) fn gsd18_cset(a:int, off:int, v:int) -> int = bslice_put_u64_le(a + a_cnt(), off, v);

/// Increment a 64-bit integer slot in the counter array by one.
effect(mmap) fn cinc(a:int, off:int) -> int = gsd18_cset(a, off, cget(a, off) + 1);

/// Add a delta to a 64-bit integer slot in the counter array.
effect(mmap) fn cadd(a:int, off:int, d:int) -> int = gsd18_cset(a, off, cget(a, off) + d);

// Byte copy & compare helpers
/// Execute one byte copy step for memcpy_b.
effect(mmap) fn cp_step(st:int, i:int, src:int, dst:int, n:int) -> int = i >= n ? st : (buf_set_byte(dst, i, buf_byte(src, i)) & 0);

/// Copy a bounded byte range between memory buffers.
effect(mmap) fn memcpy_b(dst:int, src:int, n:int) -> int = n <= 0 ? 0 : (iterate(cp_step, n, 0, src, dst, n) & 0);

/// Execute one byte comparison step for memeq_b.
effect(mmap) fn gsd18_memeq_step(st:int, i:int, p1:int, p2:int) -> int = st == 0 ? 0 : (buf_byte(p1, i) == buf_byte(p2, i) ? 1 : 0);

/// Compare two bounded byte ranges for equality.
effect(mmap) fn memeq_b(p1:int, p2:int, n:int) -> int = n <= 0 ? 1 : iterate(gsd18_memeq_step, n, 1, p1, p2);

/// Advance one byte while computing a NUL-terminated string length.
effect(mmap) fn cslen_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  buf_byte(p, i) == 0 ? ((1 << 32) | i) : (i + 1);

/// Return the length of a NUL-terminated C string.
effect(mmap) fn w27_sdd_cstrlen(p:int) -> int = p == 0 ? 0 : (iterate(cslen_step, 4096, 0, p) & 4294967295);

// Char predicates
/// Check whether a byte can start an identifier.
fn gsd18_is_ident_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

/// Check whether a byte is valid inside an identifier.
fn is_ident_char(c:int) -> int =
  (gsd18_is_ident_start(c) != 0 || (c >= 48 && c <= 57)) ? 1 : 0;

/// Check whether a byte is an ASCII decimal digit.
fn w27_sdd_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Check whether a byte is an ASCII hexadecimal digit.
fn w27_sdd_is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

/// Write or return string literal for default index.
effect(mmap) fn lit_default_index(b:int) -> int = 32 + ((bslice_put_u64_le(b, 0, 8028075858443859557) + bslice_put_u64_le(b, 8, 7310236529626132334) + bslice_put_u64_le(b, 16, 7578823052510519661) + bslice_put_u64_le(b, 24, 8535293461734450286) + (buf_set_byte(b,32,0)) & 0) & 0);
/// Write or return string literal for usage.
effect(mmap) fn lit_usage(b:int) -> int = 211 + ((bslice_put_u64_le(b, 0, 7431003592361866069) + bslice_put_u64_le(b, 8, 7306069380556873587) + bslice_put_u64_le(b, 16, 2334672638664799588) + bslice_put_u64_le(b, 24, 8315666250108331580) + bslice_put_u64_le(b, 32, 3631427874488787006) + bslice_put_u64_le(b, 40, 6714354870103795502) + bslice_put_u64_le(b, 48, 7598263559355456288) + bslice_put_u64_le(b, 56, 7578763617342682211) + bslice_put_u64_le(b, 64, 8319340521816679534) + bslice_put_u64_le(b, 72, 7650821211380596342) + bslice_put_u64_le(b, 80, 3255358300223336307) + bslice_put_u64_le(b, 88, 7236837295178476901) + bslice_put_u64_le(b, 96, 7002302865039259749) + bslice_put_u64_le(b, 104, 6566380650791662709) + bslice_put_u64_le(b, 112, 8462876649416043821) + bslice_put_u64_le(b, 120, 7742581857205640558) + bslice_put_u64_le(b, 128, 8391171955405713513) + bslice_put_u64_le(b, 136, 7809572901662776669) + bslice_put_u64_le(b, 144, 8318277584871843952) + bslice_put_u64_le(b, 152, 8100123547225905952) + bslice_put_u64_le(b, 160, 2332148221170639661) + bslice_put_u64_le(b, 168, 3274232839313108315) + bslice_put_u64_le(b, 176, 6731862648598131316) + bslice_put_u64_le(b, 184, 7307500999335041824) + bslice_put_u64_le(b, 192, 7020317066966097268) + bslice_put_u64_le(b, 200, 5629626461056150904) + (buf_set_byte(b,208,93)+buf_set_byte(b,209,93)+buf_set_byte(b,210,10)+buf_set_byte(b,211,0)) & 0) & 0);
/// Write or return string literal for emit hdr.
effect(mmap) fn lit_emit_hdr(b:int) -> int = 62 + ((bslice_put_u64_le(b, 0, 7597132141291577379) + bslice_put_u64_le(b, 8, 3630297619368796515) + bslice_put_u64_le(b, 16, 8029083839032669749) + bslice_put_u64_le(b, 24, 7959380106989565284) + bslice_put_u64_le(b, 32, 7309915515095970915) + bslice_put_u64_le(b, 40, 8104636957653628276) + bslice_put_u64_le(b, 48, 7381223250893998437) + (buf_set_byte(b,56,9)+buf_set_byte(b,57,102)+buf_set_byte(b,58,105)+buf_set_byte(b,59,108)+buf_set_byte(b,60,101)+buf_set_byte(b,61,10)+buf_set_byte(b,62,0)) & 0) & 0);
/// Write or return string literal for tab std.
effect(mmap) fn lit_tab_std(b:int) -> int = 5 + (((buf_set_byte(b,0,9)+buf_set_byte(b,1,115)+buf_set_byte(b,2,116)+buf_set_byte(b,3,100)) & 0 + (buf_set_byte(b,4,47)+buf_set_byte(b,5,0)) & 0) & 0);
/// Write or return string literal for tab.
effect(mmap) fn lit_tab(b:int) -> int = 1 + (((buf_set_byte(b,0,9)+buf_set_byte(b,1,0)) & 0) & 0);
/// Write or return string literal for nl.
effect(mmap) fn lit_nl(b:int) -> int = 1 + (((buf_set_byte(b,0,10)+buf_set_byte(b,1,0)) & 0) & 0);
/// Write or return string literal for dash.
effect(mmap) fn lit_dash(b:int) -> int = 1 + (((buf_set_byte(b,0,45)+buf_set_byte(b,1,0)) & 0) & 0);
/// Write or return string literal for err bad max dups.
effect(mmap) fn lit_err_bad_max_dups(b:int) -> int = 41 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 4992314263588914245) + bslice_put_u64_le(b, 16, 2327315652143827779) + bslice_put_u64_le(b, 24, 6879355553188176226) + bslice_put_u64_le(b, 32, 7454127395838129508) + (buf_set_byte(b,40,10)+buf_set_byte(b,41,0)) & 0) & 0);
/// Write or return string literal for err missing index arg.
effect(mmap) fn lit_err_missing_index_arg(b:int) -> int = 42 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 4992314263588914245) + bslice_put_u64_le(b, 16, 2327315652143827779) + bslice_put_u64_le(b, 24, 6874584755391916397) + bslice_put_u64_le(b, 32, 8241973763766513257) + (buf_set_byte(b,40,103)+buf_set_byte(b,41,10)+buf_set_byte(b,42,0)) & 0) & 0);
/// Write or return string literal for err unknown flag.
effect(mmap) fn lit_err_unknown_flag(b:int) -> int = 37 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 4992314263588914245) + bslice_put_u64_le(b, 16, 2327315652143827779) + bslice_put_u64_le(b, 24, 6876565001518935669) + (buf_set_byte(b,32,102)+buf_set_byte(b,33,108)+buf_set_byte(b,34,97)+buf_set_byte(b,35,103)+buf_set_byte(b,36,61)+buf_set_byte(b,37,0)) & 0) & 0);
/// Write or return string literal for err missing target.
effect(mmap) fn lit_err_missing_target(b:int) -> int = 39 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 4992314263588914245) + bslice_put_u64_le(b, 16, 2327315652143827779) + bslice_put_u64_le(b, 24, 6874584755391916397) + bslice_put_u64_le(b, 32, 2942728643174772)) & 0);
/// Write or return string literal for err missing target eq.
effect(mmap) fn lit_err_missing_target_eq(b:int) -> int = 39 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 4992314263588914245) + bslice_put_u64_le(b, 16, 2327315652143827779) + bslice_put_u64_le(b, 24, 6874584755391916397) + bslice_put_u64_le(b, 32, 17297952455418228)) & 0);
/// Write or return string literal for err missing index eq.
effect(mmap) fn lit_err_missing_index_eq(b:int) -> int = 38 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 4992314263588914245) + bslice_put_u64_le(b, 16, 2327315652143827779) + bslice_put_u64_le(b, 24, 6874584755391916397) + (buf_set_byte(b,32,105)+buf_set_byte(b,33,110)+buf_set_byte(b,34,100)+buf_set_byte(b,35,101)+buf_set_byte(b,36,120)+buf_set_byte(b,37,61)+buf_set_byte(b,38,0)) & 0) & 0);
/// Write or return string literal for err af missing index.
effect(mmap) fn lit_err_af_missing_index(b:int) -> int = 40 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 6076835149831816261) + bslice_put_u64_le(b, 16, 5278577467543078479) + bslice_put_u64_le(b, 24, 7956017156253884492) + bslice_put_u64_le(b, 32, 4429401715542417255) + (buf_set_byte(b,40,0)) & 0) & 0);
/// Write or return string literal for err af target.
effect(mmap) fn lit_err_af_target(b:int) -> int = 33 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 6076835149831816261) + bslice_put_u64_le(b, 16, 5278577467543078479) + bslice_put_u64_le(b, 24, 8387223622006349900) + (buf_set_byte(b,32,61)+buf_set_byte(b,33,0)) & 0) & 0);
/// Write or return string literal for hint pfx.
effect(mmap) fn lit_hint_pfx(b:int) -> int = 18 + ((bslice_put_u64_le(b, 0, 6144111951598605395) + bslice_put_u64_le(b, 8, 7358974486337052496) + (buf_set_byte(b,16,110)+buf_set_byte(b,17,61)+buf_set_byte(b,18,0)) & 0) & 0);
/// Write or return string literal for csha.
effect(mmap) fn lit_csha(b:int) -> int = 17 + ((bslice_put_u64_le(b, 0, 7163378107181785888) + bslice_put_u64_le(b, 8, 3905009453147057249) + (buf_set_byte(b,16,61)+buf_set_byte(b,17,0)) & 0) & 0);
/// Write or return string literal for reuse.
effect(mmap) fn lit_reuse(b:int) -> int = 7 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,114)+buf_set_byte(b,2,101)+buf_set_byte(b,3,117)) & 0 + (buf_set_byte(b,4,115)+buf_set_byte(b,5,101)+buf_set_byte(b,6,61)+buf_set_byte(b,7,0)) & 0) & 0);
/// Write or return string literal for file eq.
effect(mmap) fn lit_file_eq(b:int) -> int = 6 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,102)+buf_set_byte(b,2,105)+buf_set_byte(b,3,108)) & 0 + (buf_set_byte(b,4,101)+buf_set_byte(b,5,61)+buf_set_byte(b,6,0)) & 0) & 0);
/// Write or return string literal for colon.
effect(mmap) fn lit_colon(b:int) -> int = 1 + (((buf_set_byte(b,0,58)+buf_set_byte(b,1,0)) & 0) & 0);
/// Write or return string literal for j open.
effect(mmap) fn lit_j_open(b:int) -> int = 10 + (((buf_set_byte(b,0,123)+buf_set_byte(b,1,34)+buf_set_byte(b,2,104)+buf_set_byte(b,3,105)) & 0 + (buf_set_byte(b,4,110)+buf_set_byte(b,5,116)+buf_set_byte(b,6,115)+buf_set_byte(b,7,34)) & 0 + (buf_set_byte(b,8,58)+buf_set_byte(b,9,91)+buf_set_byte(b,10,0)) & 0) & 0);
/// Write or return string literal for j close fail.
effect(mmap) fn lit_j_close_fail(b:int) -> int = 28 + ((bslice_put_u64_le(b, 0, 8463496752511724637) + bslice_put_u64_le(b, 8, 5496996589660152435) + bslice_put_u64_le(b, 16, 7738140083766832162) + (buf_set_byte(b,24,101)+buf_set_byte(b,25,100)+buf_set_byte(b,26,34)+buf_set_byte(b,27,58)+buf_set_byte(b,28,0)) & 0) & 0);
/// Write or return string literal for j close pass.
effect(mmap) fn lit_j_close_pass(b:int) -> int = 28 + ((bslice_put_u64_le(b, 0, 8463496752511724637) + bslice_put_u64_le(b, 8, 6004214540642427507) + bslice_put_u64_le(b, 16, 7738140083766832162) + (buf_set_byte(b,24,101)+buf_set_byte(b,25,100)+buf_set_byte(b,26,34)+buf_set_byte(b,27,58)+buf_set_byte(b,28,0)) & 0) & 0);
/// Write or return string literal for j hcnt.
effect(mmap) fn lit_j_hcnt(b:int) -> int = 14 + (((buf_set_byte(b,0,44)+buf_set_byte(b,1,34)+buf_set_byte(b,2,104)+buf_set_byte(b,3,105)) & 0 + (buf_set_byte(b,4,110)+buf_set_byte(b,5,116)+buf_set_byte(b,6,95)+buf_set_byte(b,7,99)) & 0 + (buf_set_byte(b,8,111)+buf_set_byte(b,9,117)+buf_set_byte(b,10,110)+buf_set_byte(b,11,116)) & 0 + (buf_set_byte(b,12,34)+buf_set_byte(b,13,58)+buf_set_byte(b,14,0)) & 0) & 0);
/// Write or return string literal for j ient.
effect(mmap) fn lit_j_ient(b:int) -> int = 17 + ((bslice_put_u64_le(b, 0, 6879359912831951404) + bslice_put_u64_le(b, 8, 2482439323177479781) + (buf_set_byte(b,16,58)+buf_set_byte(b,17,0)) & 0) & 0);
/// Write or return string literal for j end.
effect(mmap) fn lit_j_end(b:int) -> int = 16 + ((bslice_put_u64_le(b, 0, 7809082816003187244) + bslice_put_u64_le(b, 8, 755814438222914153) + (buf_set_byte(b,16,0)) & 0) & 0);
/// Write or return string literal for j abort.
effect(mmap) fn lit_j_abort(b:int) -> int = 3 + (((buf_set_byte(b,0,93)+buf_set_byte(b,1,125)+buf_set_byte(b,2,10)+buf_set_byte(b,3,0)) & 0) & 0);
/// Write or return string literal for j fn.
effect(mmap) fn lit_j_fn(b:int) -> int = 6 + (((buf_set_byte(b,0,123)+buf_set_byte(b,1,34)+buf_set_byte(b,2,102)+buf_set_byte(b,3,110)) & 0 + (buf_set_byte(b,4,34)+buf_set_byte(b,5,58)+buf_set_byte(b,6,0)) & 0) & 0);
/// Write or return string literal for j csha.
effect(mmap) fn lit_j_csha(b:int) -> int = 20 + ((bslice_put_u64_le(b, 0, 7597132141291577900) + bslice_put_u64_le(b, 8, 3558240025330868579) + (buf_set_byte(b,16,54)+buf_set_byte(b,17,34)+buf_set_byte(b,18,58)+buf_set_byte(b,19,34)+buf_set_byte(b,20,0)) & 0) & 0);
/// Write or return string literal for j rmod.
effect(mmap) fn lit_j_rmod(b:int) -> int = 17 + ((bslice_put_u64_le(b, 0, 7310315698719435810) + bslice_put_u64_le(b, 8, 2478506421389323615) + (buf_set_byte(b,16,58)+buf_set_byte(b,17,0)) & 0) & 0);
/// Write or return string literal for j rfn.
effect(mmap) fn lit_j_rfn(b:int) -> int = 12 + (((buf_set_byte(b,0,44)+buf_set_byte(b,1,34)+buf_set_byte(b,2,114)+buf_set_byte(b,3,101)) & 0 + (buf_set_byte(b,4,117)+buf_set_byte(b,5,115)+buf_set_byte(b,6,101)+buf_set_byte(b,7,95)) & 0 + (buf_set_byte(b,8,102)+buf_set_byte(b,9,110)+buf_set_byte(b,10,34)+buf_set_byte(b,11,58)) & 0 + (buf_set_byte(b,12,0)) & 0) & 0);
/// Write or return string literal for j file.
effect(mmap) fn lit_j_file(b:int) -> int = 8 + (((buf_set_byte(b,0,44)+buf_set_byte(b,1,34)+buf_set_byte(b,2,102)+buf_set_byte(b,3,105)) & 0 + (buf_set_byte(b,4,108)+buf_set_byte(b,5,101)+buf_set_byte(b,6,34)+buf_set_byte(b,7,58)) & 0 + (buf_set_byte(b,8,0)) & 0) & 0);
/// Write or return string literal for j rb.
effect(mmap) fn lit_j_rb(b:int) -> int = 1 + (((buf_set_byte(b,0,125)+buf_set_byte(b,1,0)) & 0) & 0);
/// Write or return string literal for fail dup.
effect(mmap) fn lit_fail_dup(b:int) -> int = 59 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 4992314263588914245) + bslice_put_u64_le(b, 16, 2327315652143827779) + bslice_put_u64_le(b, 24, 7223050802328331634) + bslice_put_u64_le(b, 32, 7310575174727528565) + bslice_put_u64_le(b, 40, 8462094784745730911) + bslice_put_u64_le(b, 48, 7738140083766715502) + (buf_set_byte(b,56,101)+buf_set_byte(b,57,100)+buf_set_byte(b,58,61)+buf_set_byte(b,59,0)) & 0) & 0);
/// Write or return string literal for pass chk.
effect(mmap) fn lit_pass_chk(b:int) -> int = 32 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 4992314263588914245) + bslice_put_u64_le(b, 16, 2329296972264852291) + bslice_put_u64_le(b, 24, 4423772245888165987) + (buf_set_byte(b,32,0)) & 0) & 0);
/// Write or return string literal for sp hints.
effect(mmap) fn lit_sp_hints(b:int) -> int = 7 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,104)+buf_set_byte(b,2,105)+buf_set_byte(b,3,110)) & 0 + (buf_set_byte(b,4,116)+buf_set_byte(b,5,115)+buf_set_byte(b,6,61)+buf_set_byte(b,7,0)) & 0) & 0);
/// Write or return string literal for sp ient.
effect(mmap) fn lit_sp_ient(b:int) -> int = 15 + ((bslice_put_u64_le(b, 0, 7304689497490221344) + bslice_put_u64_le(b, 8, 17296852977349742)) & 0);
/// Write or return string literal for sp zlib.
effect(mmap) fn lit_sp_zlib(b:int) -> int = 13 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,122)+buf_set_byte(b,2,101)+buf_set_byte(b,3,114)) & 0 + (buf_set_byte(b,4,111)+buf_set_byte(b,5,95)+buf_set_byte(b,6,108)+buf_set_byte(b,7,105)) & 0 + (buf_set_byte(b,8,98)+buf_set_byte(b,9,99)+buf_set_byte(b,10,61)+buf_set_byte(b,11,49)) & 0 + (buf_set_byte(b,12,10)+buf_set_byte(b,13,0)) & 0) & 0);
/// Write or return string literal for af pass.
effect(mmap) fn lit_af_pass(b:int) -> int = 32 + ((bslice_put_u64_le(b, 0, 4926731646333309767) + bslice_put_u64_le(b, 8, 6076835149831816261) + bslice_put_u64_le(b, 16, 5999164403038635599) + bslice_put_u64_le(b, 24, 4427994374934503507) + (buf_set_byte(b,32,0)) & 0) & 0);
/// Write or return string literal for sp checked.
effect(mmap) fn lit_sp_checked(b:int) -> int = 9 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,99)+buf_set_byte(b,2,104)+buf_set_byte(b,3,101)) & 0 + (buf_set_byte(b,4,99)+buf_set_byte(b,5,107)+buf_set_byte(b,6,101)+buf_set_byte(b,7,100)) & 0 + (buf_set_byte(b,8,61)+buf_set_byte(b,9,0)) & 0) & 0);
/// Write or return string literal for sp fixed.
effect(mmap) fn lit_sp_fixed(b:int) -> int = 7 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,102)+buf_set_byte(b,2,105)+buf_set_byte(b,3,120)) & 0 + (buf_set_byte(b,4,101)+buf_set_byte(b,5,100)+buf_set_byte(b,6,61)+buf_set_byte(b,7,0)) & 0) & 0);
/// Write or return string literal for sp imp.
effect(mmap) fn lit_sp_imp(b:int) -> int = 15 + ((bslice_put_u64_le(b, 0, 8319400234613303584) + bslice_put_u64_le(b, 8, 17280360218124639)) & 0);
/// Write or return string literal for sp dry.
effect(mmap) fn lit_sp_dry(b:int) -> int = 9 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,100)+buf_set_byte(b,2,114)+buf_set_byte(b,3,121)) & 0 + (buf_set_byte(b,4,95)+buf_set_byte(b,5,114)+buf_set_byte(b,6,117)+buf_set_byte(b,7,110)) & 0 + (buf_set_byte(b,8,61)+buf_set_byte(b,9,0)) & 0) & 0);
/// Write or return string literal for sp cskip.
effect(mmap) fn lit_sp_cskip(b:int) -> int = 15 + ((bslice_put_u64_le(b, 0, 8313491476272079648) + bslice_put_u64_le(b, 8, 17280360420239723)) & 0);
/// Write or return string literal for sp tskip.
effect(mmap) fn lit_sp_tskip(b:int) -> int = 17 + ((bslice_put_u64_le(b, 0, 7809639186133316640) + bslice_put_u64_le(b, 8, 7234312004547867487) + (buf_set_byte(b,16,61)+buf_set_byte(b,17,0)) & 0) & 0);
/// Write or return string literal for af plan.
effect(mmap) fn lit_af_plan(b:int) -> int = 16 + ((bslice_put_u64_le(b, 0, 6870321797881156929) + bslice_put_u64_le(b, 8, 4426587772689665104) + (buf_set_byte(b,16,0)) & 0) & 0);
/// Write or return string literal for af appl.
effect(mmap) fn lit_af_appl(b:int) -> int = 19 + ((bslice_put_u64_le(b, 0, 6870321797881156929) + bslice_put_u64_le(b, 8, 2325059488745279553) + (buf_set_byte(b,16,102)+buf_set_byte(b,17,110)+buf_set_byte(b,18,61)+buf_set_byte(b,19,0)) & 0) & 0);
/// Write or return string literal for sp imp eq.
effect(mmap) fn lit_sp_imp_eq(b:int) -> int = 8 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,105)+buf_set_byte(b,2,109)+buf_set_byte(b,3,112)) & 0 + (buf_set_byte(b,4,111)+buf_set_byte(b,5,114)+buf_set_byte(b,6,116)+buf_set_byte(b,7,61)) & 0 + (buf_set_byte(b,8,0)) & 0) & 0);
/// Write or return string literal for af suf.
effect(mmap) fn lit_af_suf(b:int) -> int = 11 + (((buf_set_byte(b,0,46)+buf_set_byte(b,1,103)+buf_set_byte(b,2,115)+buf_set_byte(b,3,95)) & 0 + (buf_set_byte(b,4,97)+buf_set_byte(b,5,117)+buf_set_byte(b,6,116)+buf_set_byte(b,7,111)) & 0 + (buf_set_byte(b,8,102)+buf_set_byte(b,9,105)+buf_set_byte(b,10,120)+buf_set_byte(b,11,0)) & 0) & 0);
/// Write or return string literal for sem dup.
effect(mmap) fn lit_sem_dup(b:int) -> int = 19 + ((bslice_put_u64_le(b, 0, 4848499168920814931) + bslice_put_u64_le(b, 8, 7018986601880831071) + (buf_set_byte(b,16,49)+buf_set_byte(b,17,54)+buf_set_byte(b,18,61)+buf_set_byte(b,19,0)) & 0) & 0);
/// Write or return string literal for sp first.
effect(mmap) fn lit_sp_first(b:int) -> int = 7 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,102)+buf_set_byte(b,2,105)+buf_set_byte(b,3,114)) & 0 + (buf_set_byte(b,4,115)+buf_set_byte(b,5,116)+buf_set_byte(b,6,61)+buf_set_byte(b,7,0)) & 0) & 0);
/// Write or return string literal for sp dup.
effect(mmap) fn lit_sp_dup(b:int) -> int = 5 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,100)+buf_set_byte(b,2,117)+buf_set_byte(b,3,112)) & 0 + (buf_set_byte(b,4,61)+buf_set_byte(b,5,0)) & 0) & 0);
/// Write or return string literal for sem fail.
effect(mmap) fn lit_sem_fail(b:int) -> int = 53 + ((bslice_put_u64_le(b, 0, 5638873168591409991) + bslice_put_u64_le(b, 8, 6144111951598537044) + bslice_put_u64_le(b, 16, 8223656797089971536) + bslice_put_u64_le(b, 24, 8458953544634163557) + bslice_put_u64_le(b, 32, 8675445193474006896) + bslice_put_u64_le(b, 40, 7358992177762231651) + (buf_set_byte(b,48,105)+buf_set_byte(b,49,108)+buf_set_byte(b,50,101)+buf_set_byte(b,51,115)+buf_set_byte(b,52,61)+buf_set_byte(b,53,0)) & 0) & 0);
/// Write or return string literal for sem pass.
effect(mmap) fn lit_sem_pass(b:int) -> int = 29 + ((bslice_put_u64_le(b, 0, 5638873168591409991) + bslice_put_u64_le(b, 8, 6144111951598537044) + bslice_put_u64_le(b, 16, 7358973408166559056) + (buf_set_byte(b,24,105)+buf_set_byte(b,25,108)+buf_set_byte(b,26,101)+buf_set_byte(b,27,115)+buf_set_byte(b,28,61)+buf_set_byte(b,29,0)) & 0) & 0);
/// Write or return string literal for sem mtgt.
effect(mmap) fn lit_sem_mtgt(b:int) -> int = 38 + ((bslice_put_u64_le(b, 0, 5638873168591409991) + bslice_put_u64_le(b, 8, 6144111951598537044) + bslice_put_u64_le(b, 16, 7863368826900331856) + bslice_put_u64_le(b, 24, 8385534755100390249) + (buf_set_byte(b,32,97)+buf_set_byte(b,33,114)+buf_set_byte(b,34,103)+buf_set_byte(b,35,101)+buf_set_byte(b,36,116)+buf_set_byte(b,37,61)+buf_set_byte(b,38,0)) & 0) & 0);
/// Write or return string literal for sp fns.
effect(mmap) fn lit_sp_fns(b:int) -> int = 5 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,102)+buf_set_byte(b,2,110)+buf_set_byte(b,3,115)) & 0 + (buf_set_byte(b,4,61)+buf_set_byte(b,5,0)) & 0) & 0);
/// Write or return string literal for sp dgrp.
effect(mmap) fn lit_sp_dgrp(b:int) -> int = 12 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,100)+buf_set_byte(b,2,117)+buf_set_byte(b,3,112)) & 0 + (buf_set_byte(b,4,95)+buf_set_byte(b,5,103)+buf_set_byte(b,6,114)+buf_set_byte(b,7,111)) & 0 + (buf_set_byte(b,8,117)+buf_set_byte(b,9,112)+buf_set_byte(b,10,115)+buf_set_byte(b,11,61)) & 0 + (buf_set_byte(b,12,0)) & 0) & 0);
/// Write or return string literal for sp dcnt.
effect(mmap) fn lit_sp_dcnt(b:int) -> int = 11 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,100)+buf_set_byte(b,2,117)+buf_set_byte(b,3,112)) & 0 + (buf_set_byte(b,4,95)+buf_set_byte(b,5,99)+buf_set_byte(b,6,111)+buf_set_byte(b,7,117)) & 0 + (buf_set_byte(b,8,110)+buf_set_byte(b,9,116)+buf_set_byte(b,10,61)+buf_set_byte(b,11,0)) & 0) & 0);
/// Write or return string literal for sp mdup.
effect(mmap) fn lit_sp_mdup(b:int) -> int = 10 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,109)+buf_set_byte(b,2,97)+buf_set_byte(b,3,120)) & 0 + (buf_set_byte(b,4,95)+buf_set_byte(b,5,100)+buf_set_byte(b,6,117)+buf_set_byte(b,7,112)) & 0 + (buf_set_byte(b,8,115)+buf_set_byte(b,9,61)+buf_set_byte(b,10,0)) & 0) & 0);
/// Write or return string literal for sp anorm.
effect(mmap) fn lit_sp_anorm(b:int) -> int = 13 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,97)+buf_set_byte(b,2,108)+buf_set_byte(b,3,112)) & 0 + (buf_set_byte(b,4,104)+buf_set_byte(b,5,97)+buf_set_byte(b,6,95)+buf_set_byte(b,7,110)) & 0 + (buf_set_byte(b,8,111)+buf_set_byte(b,9,114)+buf_set_byte(b,10,109)+buf_set_byte(b,11,61)) & 0 + (buf_set_byte(b,12,49)+buf_set_byte(b,13,0)) & 0) & 0);
/// Write or return string literal for import pfx.
effect(mmap) fn lit_import_pfx(b:int) -> int = 7 + (((buf_set_byte(b,0,105)+buf_set_byte(b,1,109)+buf_set_byte(b,2,112)+buf_set_byte(b,3,111)) & 0 + (buf_set_byte(b,4,114)+buf_set_byte(b,5,116)+buf_set_byte(b,6,32)+buf_set_byte(b,7,0)) & 0) & 0);
/// Write or return string literal for fn pfx.
effect(mmap) fn lit_fn_pfx(b:int) -> int = 3 + (((buf_set_byte(b,0,102)+buf_set_byte(b,1,110)+buf_set_byte(b,2,32)+buf_set_byte(b,3,0)) & 0) & 0);
/// Write or return string literal for arrow sp.
effect(mmap) fn lit_arrow_sp(b:int) -> int = 5 + (((buf_set_byte(b,0,41)+buf_set_byte(b,1,32)+buf_set_byte(b,2,45)+buf_set_byte(b,3,62)) & 0 + (buf_set_byte(b,4,32)+buf_set_byte(b,5,0)) & 0) & 0);
/// Write or return string literal for eq sp.
effect(mmap) fn lit_eq_sp(b:int) -> int = 3 + (((buf_set_byte(b,0,32)+buf_set_byte(b,1,61)+buf_set_byte(b,2,32)+buf_set_byte(b,3,0)) & 0) & 0);
/// Write or return string literal for ints get.
effect(mmap) fn lit_ints_get(b:int) -> int = 9 + (((buf_set_byte(b,0,105)+buf_set_byte(b,1,110)+buf_set_byte(b,2,116)+buf_set_byte(b,3,115)) & 0 + (buf_set_byte(b,4,95)+buf_set_byte(b,5,103)+buf_set_byte(b,6,101)+buf_set_byte(b,7,116)) & 0 + (buf_set_byte(b,8,40)+buf_set_byte(b,9,0)) & 0) & 0);
/// Write or return string literal for true.
effect(mmap) fn lit_true(b:int) -> int = 4 + (((buf_set_byte(b,0,116)+buf_set_byte(b,1,114)+buf_set_byte(b,2,117)+buf_set_byte(b,3,101)) & 0 + (buf_set_byte(b,4,0)) & 0) & 0);
/// Write or return string literal for false.
effect(mmap) fn lit_false(b:int) -> int = 5 + (((buf_set_byte(b,0,102)+buf_set_byte(b,1,97)+buf_set_byte(b,2,108)+buf_set_byte(b,3,115)) & 0 + (buf_set_byte(b,4,101)+buf_set_byte(b,5,0)) & 0) & 0);
/// Write or return string literal for t10 sp.
effect(mmap) fn lit_t10_sp(b:int) -> int = 5 + (((buf_set_byte(b,0,49)+buf_set_byte(b,1,32)+buf_set_byte(b,2,58)+buf_set_byte(b,3,32)) & 0 + (buf_set_byte(b,4,48)+buf_set_byte(b,5,0)) & 0) & 0);
/// Write or return string literal for t01 sp.
effect(mmap) fn lit_t01_sp(b:int) -> int = 5 + (((buf_set_byte(b,0,48)+buf_set_byte(b,1,32)+buf_set_byte(b,2,58)+buf_set_byte(b,3,32)) & 0 + (buf_set_byte(b,4,49)+buf_set_byte(b,5,0)) & 0) & 0);
/// Write or return string literal for t10.
effect(mmap) fn lit_t10(b:int) -> int = 3 + (((buf_set_byte(b,0,49)+buf_set_byte(b,1,58)+buf_set_byte(b,2,48)+buf_set_byte(b,3,0)) & 0) & 0);
/// Write or return string literal for t01.
effect(mmap) fn lit_t01(b:int) -> int = 3 + (((buf_set_byte(b,0,48)+buf_set_byte(b,1,58)+buf_set_byte(b,2,49)+buf_set_byte(b,3,0)) & 0) & 0);
/// Check whether a CLI argument equals --strict.
effect(mmap) fn eq_strict(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==116 && buf_byte(p,4)==114 && buf_byte(p,5)==105 && buf_byte(p,6)==99 && buf_byte(p,7)==116 && buf_byte(p,8)==0) ? 1 : 0;
/// Check whether a CLI argument equals --json.
effect(mmap) fn eq_json(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==106 && buf_byte(p,3)==115 && buf_byte(p,4)==111 && buf_byte(p,5)==110 && buf_byte(p,6)==0) ? 1 : 0;
/// Check whether a CLI argument equals --emit-index.
effect(mmap) fn eq_emit_index(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==101 && buf_byte(p,3)==109 && buf_byte(p,4)==105 && buf_byte(p,5)==116 && buf_byte(p,6)==45 && buf_byte(p,7)==105 && buf_byte(p,8)==110 && buf_byte(p,9)==100 && buf_byte(p,10)==101 && buf_byte(p,11)==120 && buf_byte(p,12)==0) ? 1 : 0;
/// Check whether a CLI argument equals --autofix.
effect(mmap) fn eq_autofix(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==97 && buf_byte(p,3)==117 && buf_byte(p,4)==116 && buf_byte(p,5)==111 && buf_byte(p,6)==102 && buf_byte(p,7)==105 && buf_byte(p,8)==120 && buf_byte(p,9)==0) ? 1 : 0;
/// Check whether a CLI argument equals --dry-run.
effect(mmap) fn eq_dry_run(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==100 && buf_byte(p,3)==114 && buf_byte(p,4)==121 && buf_byte(p,5)==45 && buf_byte(p,6)==114 && buf_byte(p,7)==117 && buf_byte(p,8)==110 && buf_byte(p,9)==0) ? 1 : 0;
/// Check whether a CLI argument equals --alpha-dups.
effect(mmap) fn eq_alpha_dups(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==97 && buf_byte(p,3)==108 && buf_byte(p,4)==112 && buf_byte(p,5)==104 && buf_byte(p,6)==97 && buf_byte(p,7)==45 && buf_byte(p,8)==100 && buf_byte(p,9)==117 && buf_byte(p,10)==112 && buf_byte(p,11)==115 && buf_byte(p,12)==0) ? 1 : 0;
/// Check whether a CLI argument equals --skip-const.
effect(mmap) fn eq_skip_const(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==107 && buf_byte(p,4)==105 && buf_byte(p,5)==112 && buf_byte(p,6)==45 && buf_byte(p,7)==99 && buf_byte(p,8)==111 && buf_byte(p,9)==110 && buf_byte(p,10)==115 && buf_byte(p,11)==116 && buf_byte(p,12)==0) ? 1 : 0;
/// Check whether a CLI argument equals --skip-trivial.
effect(mmap) fn eq_skip_trivial(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==107 && buf_byte(p,4)==105 && buf_byte(p,5)==112 && buf_byte(p,6)==45 && buf_byte(p,7)==116 && buf_byte(p,8)==114 && buf_byte(p,9)==105 && buf_byte(p,10)==118 && buf_byte(p,11)==105 && buf_byte(p,12)==97 && buf_byte(p,13)==108 && buf_byte(p,14)==0) ? 1 : 0;
/// Check whether a CLI argument equals --quiet.
effect(mmap) fn eq_quiet(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==113 && buf_byte(p,3)==117 && buf_byte(p,4)==105 && buf_byte(p,5)==101 && buf_byte(p,6)==116 && buf_byte(p,7)==0) ? 1 : 0;
/// Check whether a CLI argument equals --max-dups.
effect(mmap) fn eq_max_dups(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==109 && buf_byte(p,3)==97 && buf_byte(p,4)==120 && buf_byte(p,5)==45 && buf_byte(p,6)==100 && buf_byte(p,7)==117 && buf_byte(p,8)==112 && buf_byte(p,9)==115 && buf_byte(p,10)==0) ? 1 : 0;
/// Check whether a CLI argument equals --index.
effect(mmap) fn eq_index(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==105 && buf_byte(p,3)==110 && buf_byte(p,4)==100 && buf_byte(p,5)==101 && buf_byte(p,6)==120 && buf_byte(p,7)==0) ? 1 : 0;
/// Check whether a CLI argument equals -h.
effect(mmap) fn eq_h(p:int) -> int = (buf_byte(p,0)==45 && buf_byte(p,1)==104 && buf_byte(p,2)==0) ? 1 : 0;
/// Check whether a CLI argument equals --help.
effect(mmap) fn eq_help(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==104 && buf_byte(p,3)==101 && buf_byte(p,4)==108 && buf_byte(p,5)==112 && buf_byte(p,6)==0) ? 1 : 0;
/// Populate one entry of the SHA-256 round constant table.
effect(mmap) fn sha_init_k_step(st:int, i:int, a:int) -> int = bslice_put_u32_le(a, 8586240 + i * 4, std_sha256_k(i)) + (st & 0);

/// Initialize the SHA-256 round constant table in arena memory.
effect(mmap) fn sha_init_k(a:int) -> int = iterate(sha_init_k_step, 64, 0, a) & 0;

// IO helpers
/// Write remaining bytes in a loop step for gsd18_write_all.
effect(write) fn gsd18_wr_all_step(st:int, i:int, fd:int, p:int, n:int) -> int =
  st < 0 || st >= n ? st :
  let k = w27_sdd_fx_write(fd, p + st, n - st) in
  k <= 0 ? (0 - 1) : (st + k);

/// Write an entire byte buffer to a file descriptor.
effect(write) fn gsd18_write_all(fd:int, p:int, n:int) -> int =
  n <= 0 ? 0 :
  (let r = iterate(gsd18_wr_all_step, 64, 0, fd, p, n) in r == n ? 0 : (0 - 1));

/// Write a NUL-terminated C string to a file descriptor.
effect(write, mmap) fn gsd18_write_cstr(fd:int, p:int) -> int = gsd18_write_all(fd, p, w27_sdd_cstrlen(p));

/// Reverse decimal digits step for unsigned integer formatting.
effect(mmap) fn gsdw16_u64_rev_step(st:int, i:int, b:int) -> int =
  let v = (st >> 8) in
  let cnt = st & 255 in
  v == 0 ? st :
  let _0 = buf_set_byte(b, cnt, 48 + (v % 10)) in
  ((v / 10) << 8) | ((cnt + 1) + (_0 & 0));

/// Reverse formatted digits in place into forward order.
effect(mmap) fn gsd18_rev_step(st:int, i:int, b:int, cnt:int) -> int =
  let j = cnt - 1 - i in
  let t = buf_byte(b, i) in
  let _0 = buf_set_byte(b, i, buf_byte(b, j)) in
  let _1 = buf_set_byte(b, j, t) in
  (_0 + _1) & 0;

/// Format an unsigned 64-bit integer as decimal ASCII into a buffer.
effect(mmap) fn wr_u64_fmt(b:int, v:int) -> int =
  v == 0 ? (let _0 = buf_set_byte(b, 0, 48) in 1 + (_0 & 0)) :
  let r = iterate(gsdw16_u64_rev_step, 24, v << 8, b) in
  let cnt = r & 255 in
  let _rv = iterate(gsd18_rev_step, cnt >> 1, 0, b, cnt) in
  cnt + (_rv & 0);

/// Write an unsigned 64-bit integer in decimal to a file descriptor.
effect(write, mmap) fn gsd18_write_u64(fd:int, a:int, v:int) -> int =
  let b = a + a_scratch() + 4096 in
  let n = wr_u64_fmt(b, v) in
  gsd18_write_all(fd, b, n);

/// Emit one JSON-escaped byte step.
effect(write, mmap) fn wr_json_esc_step(st:int, i:int, fd:int, s:int, b:int) -> int =
  let c = buf_byte(s, i) in
  c == 34 ? (let _0 = buf_set_byte(b,0,92)+buf_set_byte(b,1,34) in gsd18_write_all(fd, b, 2) + (_0 & 0)) :
  c == 92 ? (let _0 = buf_set_byte(b,0,92)+buf_set_byte(b,1,92) in gsd18_write_all(fd, b, 2) + (_0 & 0)) :
  c == 10 ? (let _0 = buf_set_byte(b,0,92)+buf_set_byte(b,1,110) in gsd18_write_all(fd, b, 2) + (_0 & 0)) :
  c == 13 ? (let _0 = buf_set_byte(b,0,92)+buf_set_byte(b,1,114) in gsd18_write_all(fd, b, 2) + (_0 & 0)) :
  c == 9  ? (let _0 = buf_set_byte(b,0,92)+buf_set_byte(b,1,116) in gsd18_write_all(fd, b, 2) + (_0 & 0)) :
  (let _0 = buf_set_byte(b, 0, c) in gsd18_write_all(fd, b, 1) + (_0 & 0));

/// Write a JSON-escaped byte slice to a file descriptor.
effect(write, mmap) fn write_json_esc(fd:int, a:int, s:int, n:int) -> int =
  let b = a + a_scratch() + 4096 in
  let _q0 = buf_set_byte(b, 0, 34) in
  let _w0 = gsd18_write_all(fd, b + (_q0 & 0), 1) in
  let _m = iterate(wr_json_esc_step, n, 0, fd, s + (_w0 & 0), b + 8) in
  let _q1 = buf_set_byte(b + (_m & 0), 0, 34) in
  let _w1 = gsd18_write_all(fd, b + (_q1 & 0), 1) in
  (_q0 + _w0 + _m + _q1 + _w1) & 0;

// File reading
/// Read remaining bytes in a loop step for read_entire_file.
effect(read) fn gsd18_rd_all_step(st:int, i:int, fd:int, buf:int, cap:int) -> int =
  (st >> 60) != 0 ? st :
  let tot = st & 16777215 in
  tot >= cap ? ((2 << 60) | tot) :
  let k = w27_sdd_fx_read(fd, buf + tot, cap - tot) in
  k < 0 ? (3 << 60) :
  k == 0 ? ((1 << 60) | tot) :
  (tot + k);

/// Read an entire file into a bounded buffer.
effect(openat, read, close, mmap) fn read_entire_file(path:int, buf:int, cap:int) -> int =
  let fd = w27_sdd_fx_open_ro(path) in
  fd < 0 ? (0 - 1) :
  let r = iterate(gsd18_rd_all_step, 4096, 0, fd, buf, cap) in
  let _cl = w27_sdd_fx_close(fd) in
  let tag = (r >> 60) & 15 in
  let tot = r & 16777215 in
  tag == 1 ? (let _z = buf_set_byte(buf, tot, 0) in tot + (_z & 0) + (_cl & 0)) :
  (0 - 1) + (_cl & 0);

// SHA-256 (FIPS 180-4) using arena a_sha_state + a_sha_k

/// Initialize the SHA-256 working state vector.
effect(mmap) fn sha_init(a:int) -> int =
  let s = a + a_sha_state() in
  let _0 = bslice_put_u32_le(s,0,1779033703)+bslice_put_u32_le(s,4,3144134277)+bslice_put_u32_le(s,8,1013904242)+bslice_put_u32_le(s,12,2773480762) in
  let _1 = bslice_put_u32_le(s,16,1359893119)+bslice_put_u32_le(s,20,2600822924)+bslice_put_u32_le(s,24,528734635)+bslice_put_u32_le(s,28,1541459225) in
  let _2 = bslice_put_u64_le(s,640,0)+bslice_put_u64_le(s,648,0) in
  (_0 + _1 + _2) & 0;

/// Load one big-endian message schedule word for SHA-256.
effect(mmap) fn gsd18_sha_load_w_step(st:int, i:int, s:int, blk:int) -> int = bslice_put_u32_le(s, 96 + i * 4, bslice_get_u32_be(blk, i * 4)) & 0;

/// Extend one SHA-256 message schedule word from prior words.
effect(mmap) fn sha_ext_w_step(st:int, i:int, s:int) -> int =
  let k = i + 16 in
  let w15 = bslice_get_u32_le(s, 96 + (k - 15) * 4) in
  let w2 = bslice_get_u32_le(s, 96 + (k - 2) * 4) in
  let s0 = (gsd18_rotr32(w15, 7) ^ gsd18_rotr32(w15, 18) ^ ((w15 & 4294967295) >> 3)) & 4294967295 in
  let s1 = (gsd18_rotr32(w2, 17) ^ gsd18_rotr32(w2, 19) ^ ((w2 & 4294967295) >> 10)) & 4294967295 in
  let v = (bslice_get_u32_le(s, 96 + (k - 16) * 4) + s0 + bslice_get_u32_le(s, 96 + (k - 7) * 4) + s1) & 4294967295 in
  bslice_put_u32_le(s, 96 + k * 4, v) & 0;

/// Execute one SHA-256 compression round.
effect(mmap) fn gsd18_sha_rnd_step(st:int, i:int, s:int, ka:int) -> int =
  let a0 = bslice_get_u32_le(s, 360) in
  let b0 = bslice_get_u32_le(s, 364) in
  let c0 = bslice_get_u32_le(s, 368) in
  let d0 = bslice_get_u32_le(s, 372) in
  let e0 = bslice_get_u32_le(s, 376) in
  let f0 = bslice_get_u32_le(s, 380) in
  let g0 = bslice_get_u32_le(s, 384) in
  let h0 = bslice_get_u32_le(s, 388) in
  let S1 = (gsd18_rotr32(e0, 6) ^ gsd18_rotr32(e0, 11) ^ gsd18_rotr32(e0, 25)) & 4294967295 in
  let ch = ((e0 & f0) ^ ((e0 ^ 4294967295) & g0)) & 4294967295 in
  let t1 = (h0 + S1 + ch + bslice_get_u32_le(ka, i * 4) + bslice_get_u32_le(s, 96 + i * 4)) & 4294967295 in
  let S0 = (gsd18_rotr32(a0, 2) ^ gsd18_rotr32(a0, 13) ^ gsd18_rotr32(a0, 22)) & 4294967295 in
  let maj = ((a0 & b0) ^ (a0 & c0) ^ (b0 & c0)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let _0 = bslice_put_u32_le(s,388,g0)+bslice_put_u32_le(s,384,f0)+bslice_put_u32_le(s,380,e0)+bslice_put_u32_le(s,376,(d0+t1)&4294967295) in
  let _1 = bslice_put_u32_le(s,372,c0)+bslice_put_u32_le(s,368,b0)+bslice_put_u32_le(s,364,a0)+bslice_put_u32_le(s,360,(t1+t2)&4294967295) in
  (_0 + _1) & 0;

/// Compress one 64-byte block into the SHA-256 state.
effect(mmap) fn gsd18_sha_compress(a:int, blk:int) -> int =
  let s = a + a_sha_state() in
  let ka = a + a_sha_k() in
  let _lw = iterate(gsd18_sha_load_w_step, 16, 0, s, blk) in
  let _ew = iterate(sha_ext_w_step, 48, 0, s + (_lw & 0)) in
  let s1 = s + (_ew & 0) in
  let _cp = (bslice_put_u32_le(s1,360,bslice_get_u32_le(s1,0))+bslice_put_u32_le(s1,364,bslice_get_u32_le(s1,4))+bslice_put_u32_le(s1,368,bslice_get_u32_le(s1,8))+bslice_put_u32_le(s1,372,bslice_get_u32_le(s1,12))+
             bslice_put_u32_le(s1,376,bslice_get_u32_le(s1,16))+bslice_put_u32_le(s1,380,bslice_get_u32_le(s1,20))+bslice_put_u32_le(s1,384,bslice_get_u32_le(s1,24))+bslice_put_u32_le(s1,388,bslice_get_u32_le(s1,28))) & 0 in
  let _rn = iterate(gsd18_sha_rnd_step, 64, 0, s + (_cp & 0), ka) in
  let s2 = s + (_rn & 0) in
  let _ad = (bslice_put_u32_le(s2,0,(bslice_get_u32_le(s2,0)+bslice_get_u32_le(s2,360))&4294967295)+
             bslice_put_u32_le(s,4,(bslice_get_u32_le(s,4)+bslice_get_u32_le(s,364))&4294967295)+
             bslice_put_u32_le(s,8,(bslice_get_u32_le(s,8)+bslice_get_u32_le(s,368))&4294967295)+
             bslice_put_u32_le(s,12,(bslice_get_u32_le(s,12)+bslice_get_u32_le(s,372))&4294967295)+
             bslice_put_u32_le(s,16,(bslice_get_u32_le(s,16)+bslice_get_u32_le(s,376))&4294967295)+
             bslice_put_u32_le(s,20,(bslice_get_u32_le(s,20)+bslice_get_u32_le(s,380))&4294967295)+
             bslice_put_u32_le(s,24,(bslice_get_u32_le(s,24)+bslice_get_u32_le(s,384))&4294967295)+
             bslice_put_u32_le(s,28,(bslice_get_u32_le(s,28)+bslice_get_u32_le(s,388))&4294967295)) & 0 in
  (_lw + _ew + _cp + _rn + _ad) & 0;

/// Process full 64-byte blocks in sequence for SHA-256.
effect(mmap) fn gsd18_sha_blk_step(st:int, i:int, a:int, data:int) -> int = gsd18_sha_compress(a, data + i * 64) & 0;

/// Convert a 4-bit nibble into a lowercase hexadecimal ASCII byte.
fn gsd18_hex_ch(n:int) -> int = (n < 10) ? (48 + n) : (87 + n);

/// Format one byte of the SHA-256 digest as two hex characters.
effect(mmap) fn sha_hex16_step(st:int, i:int, s:int, out:int) -> int =
  let w = bslice_get_u32_le(s, i * 4) in
  let _0 = buf_set_byte(out, i * 8 + 0, gsd18_hex_ch((w >> 28) & 15)) in
  let _1 = buf_set_byte(out, i * 8 + 1, gsd18_hex_ch((w >> 24) & 15)) in
  let _2 = buf_set_byte(out, i * 8 + 2, gsd18_hex_ch((w >> 20) & 15)) in
  let _3 = buf_set_byte(out, i * 8 + 3, gsd18_hex_ch((w >> 16) & 15)) in
  let _4 = buf_set_byte(out, i * 8 + 4, gsd18_hex_ch((w >> 12) & 15)) in
  let _5 = buf_set_byte(out, i * 8 + 5, gsd18_hex_ch((w >> 8) & 15)) in
  let _6 = buf_set_byte(out, i * 8 + 6, gsd18_hex_ch((w >> 4) & 15)) in
  let _7 = buf_set_byte(out, i * 8 + 7, gsd18_hex_ch(w & 15)) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// Zero one byte in a scratch buffer.
effect(mmap) fn gsd18_zero_step(st:int, i:int, p:int) -> int = buf_set_byte(p, i, 0) & 0;

/// Compute a 16-hex-char SHA-256 prefix for a byte slice.
effect(mmap) fn sha256_hex16(a:int, data:int, len:int, out:int) -> int =
  let _in = sha_init(a) in
  let s = a + a_sha_state() in
  let nblk = len / 64 in
  let rem = len % 64 in
  let _mb = iterate(gsd18_sha_blk_step, nblk, 0, a, data) in
  let tb = s + 400 in
  let _cp = memcpy_b(tb, data + nblk * 64, rem) in
  let _80 = buf_set_byte(tb, rem, 128) in
  let zend = (rem < 56) ? 64 : 128 in
  let _z0 = iterate(gsd18_zero_step, zend - rem - 1, 0, tb + rem + 1) in
  let bitlen = len * 8 in
  let loff = zend - 8 in
  let _l0 = bslice_put_u32_be(tb, loff, (bitlen >> 32) & 4294967295) in
  let _l1 = bslice_put_u32_be(tb, loff + 4, bitlen & 4294967295) in
  let _c0 = gsd18_sha_compress(a, tb) in
  let _c1 = zend == 128 ? gsd18_sha_compress(a, tb + 64) : 0 in
  let _hx = iterate(sha_hex16_step, 2, 0, s, out) in
  let _zz = buf_set_byte(out, 16, 0) in
  (_in + _mb + _cp + _80 + _z0 + _l0 + _l1 + _c0 + _c1 + _hx + _zz) & 0;

// String scanning helpers
/// Advance one byte while searching for a target byte.
effect(mmap) fn gsd18_find_byte_step(st:int, i:int, p:int, ch:int) -> int =
  (st >> 32) != 0 ? st :
  buf_byte(p, i) == ch ? ((1 << 32) | i) : st;

/// Find the first occurrence of a byte within a slice.
effect(mmap) fn gsd18_find_byte(p:int, n:int, ch:int) -> int =
  n <= 0 ? (0 - 1) :
  let r = iterate(gsd18_find_byte_step, n, 0, p, ch) in
  (r >> 32) != 0 ? (r & 4294967295) : (0 - 1);

/// Advance one byte while searching for a 2-byte pattern.
effect(mmap) fn find_sub2_step(st:int, i:int, p:int, c0:int, c1:int) -> int =
  (st >> 32) != 0 ? st :
  (buf_byte(p, i) == c0 && buf_byte(p, i + 1) == c1) ? ((1 << 32) | i) : st;

/// Find the first occurrence of a 2-byte pattern within a slice.
effect(mmap) fn find_sub2(p:int, n:int, c0:int, c1:int) -> int =
  n < 2 ? (0 - 1) :
  let r = iterate(find_sub2_step, n - 1, 0, p, c0, c1) in
  (r >> 32) != 0 ? (r & 4294967295) : (0 - 1);

/// Advance one byte while searching for a 3-byte pattern.
effect(mmap) fn find_sub3_step(st:int, i:int, p:int, c0:int, c1:int, c2:int) -> int =
  (st >> 32) != 0 ? st :
  (buf_byte(p, i) == c0 && buf_byte(p, i + 1) == c1 && buf_byte(p, i + 2) == c2) ? ((1 << 32) | i) : st;

/// Find the first occurrence of a 3-byte pattern within a slice.
effect(mmap) fn find_sub3(p:int, n:int, c0:int, c1:int, c2:int) -> int =
  n < 3 ? (0 - 1) :
  let r = iterate(find_sub3_step, n - 2, 0, p, c0, c1, c2) in
  (r >> 32) != 0 ? (r & 4294967295) : (0 - 1);

/// Advance while scanning for the top-level '=' starting a function body.
effect(mmap) fn find_body_eq_step(st:int, i:int, p:int, n:int) -> int =
  (st >> 32) != 0 ? st :
  let c = buf_byte(p, i) in
  c != 61 ? st :
  let prev = i > 0 ? buf_byte(p, i - 1) : 0 in
  let next = (i + 1 < n) ? buf_byte(p, i + 1) : 0 in
  (prev == 61 || prev == 33 || prev == 60 || prev == 62 || next == 61) ? st :
  ((1 << 32) | i);

/// Locate the '=' token that begins a function body.
effect(mmap) fn w27_sdd_find_body_eq(p:int, n:int) -> int =
  n <= 0 ? (0 - 1) :
  let r = iterate(find_body_eq_step, n, 0, p, n) in
  (r >> 32) != 0 ? (r & 4294967295) : (0 - 1);

/// Advance past leading ASCII whitespace.
effect(mmap) fn gsd18_trim_l_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  buf_byte(p, i) == 32 ? (i + 1) : ((1 << 32) | i);

/// Return the index after leading ASCII whitespace.
effect(mmap) fn trim_l(p:int, n:int) -> int = n <= 0 ? 0 : (iterate(gsd18_trim_l_step, n, 0, p) & 4294967295);

/// Step back past trailing ASCII whitespace.
effect(mmap) fn gsd18_trim_r_step(st:int, i:int, p:int, n:int) -> int =
  (st >> 32) != 0 ? st :
  let idx = n - 1 - i in
  buf_byte(p, idx) == 32 ? idx : ((1 << 32) | (idx + 1));

/// Return the end index after trimming trailing ASCII whitespace.
effect(mmap) fn w27_sdd_trim_r(p:int, n:int) -> int = n <= 0 ? 0 : (iterate(gsd18_trim_r_step, n, n, p, n) & 4294967295);

// flatten_source: strip // comments and collapse whitespace
/// Flatten one character of source text while stripping redundant whitespace.
effect(mmap) fn flat_step(st:int, i:int, src:int, dst:int, n:int) -> int =
  let cmt = (st >> 48) & 1 in
  let psp = (st >> 47) & 1 in
  let w = st & 16777215 in
  let c = buf_byte(src, i) in
  cmt != 0 ? (c == 10 ? ((0 << 48) | (psp << 47) | w) : st) :
  (c == 47 && i + 1 < n && buf_byte(src, i + 1) == 47) ? ((1 << 48) | (psp << 47) | w) :
  (c == 13 || c == 10 || c == 9 || c == 32) ?
    (psp != 0 ? st : (let _0 = buf_set_byte(dst, w, 32) in (1 << 47) | ((w + 1) + (_0 & 0)))) :
  (let _0 = buf_set_byte(dst, w, c) in (w + 1) + (_0 & 0));

/// Normalize a source slice into a compact buffer for hashing.
effect(mmap) fn flatten_source(src:int, n:int, dst:int) -> int =
  let r = iterate(flat_step, n, 0, src, dst, n) in
  let w = r & 16777215 in
  let _z = buf_set_byte(dst, w, 0) in
  w + (_z & 0);

// Path basename
/// Advance while locating the last '/' in a file path.
effect(mmap) fn slash_step(st:int, i:int, p:int) -> int = buf_byte(p, i) == 47 ? (i + 1) : st;

/// Return the starting offset of a path's basename component.
effect(mmap) fn path_basename(p:int, n:int) -> int = p + (n <= 0 ? 0 : iterate(slash_step, n, 0, p));

// Copy non-space bytes
/// Copy one non-whitespace byte while building a signature.
effect(mmap) fn cpnsp_step(st:int, i:int, src:int, dst:int, cap:int) -> int =
  st >= cap ? st :
  let c = buf_byte(src, i) in
  c == 32 ? st : (let _0 = buf_set_byte(dst, st, c) in (st + 1) + (_0 & 0));

/// Copy a slice omitting ASCII whitespace.
effect(mmap) fn copy_nospace(src:int, n:int, dst:int, cap:int) -> int = n <= 0 ? 0 : iterate(cpnsp_step, n, 0, src, dst, cap);

// Index load & lookup
/// Parse one TSV line from the stdlib index into the entry table.
effect(mmap) fn load_idx_line(a:int, lp:int, ln:int) -> int =
  let e_cnt = cget(a, 0) in
  (ln <= 0 || buf_byte(lp, 0) == 35 || e_cnt >= max_entries()) ? 0 :
  let t0 = gsd18_find_byte(lp, ln, 9) in
  t0 != 16 ? 0 :
  let p1 = lp + t0 + 1 in let n1 = ln - t0 - 1 in
  let t1 = gsd18_find_byte(p1, n1, 9) in
  t1 < 0 ? 0 :
  let p2 = p1 + t1 + 1 in let n2 = n1 - t1 - 1 in
  let t2 = gsd18_find_byte(p2, n2, 9) in
  t2 < 0 ? 0 :
  let p3 = p2 + t2 + 1 in let n3 = n2 - t2 - 1 in
  let t3 = gsd18_find_byte(p3, n3, 9) in
  t3 < 0 ? 0 :
  let p4 = p3 + t3 + 1 in let n4 = n3 - t3 - 1 in
  let t4 = gsd18_find_byte(p4, n4, 9) in
  t4 < 0 ? 0 :
  let p5 = p4 + t4 + 1 in let n5 = n4 - t4 - 1 in
  let t5 = gsd18_find_byte(p5, n5, 9) in
  let f_len = t5 >= 0 ? t5 : n5 in
  let e = a + a_entries() + e_cnt * 64 in
  let _h = memcpy_b(e, lp, 16) in
  let _m = bslice_put_u64_le(e, 16, p1) + bslice_put_u64_le(e, 24, t1) in
  let _f = bslice_put_u64_le(e, 32, p2) + bslice_put_u64_le(e, 40, t2) in
  let _l = bslice_put_u64_le(e, 48, p5) + bslice_put_u64_le(e, 56, f_len) in
  gsd18_cset(a, 0, e_cnt + 1) + ((_h + _m + _f + _l) & 0);

/// Iterate over lines while loading the stdlib index buffer.
effect(mmap) fn load_idx_step(st:int, i:int, a:int, buf:int, n:int) -> int =
  st >= n ? st :
  let nl = gsd18_find_byte(buf + st, n - st, 10) in
  let le = nl >= 0 ? (st + nl) : n in
  let cr = (le > st && buf_byte(buf, le - 1) == 13) ? 1 : 0 in
  let _p = load_idx_line(a, buf + st, le - st - cr) in
  (nl >= 0 ? (st + nl + 1) : n) + (_p & 0);

/// Load and parse the stdlib dedup index file.
effect(openat, read, close, mmap) fn load_index(a:int, path:int) -> int =
  let buf = a + a_index_buf() in
  let sz = read_entire_file(path, buf, max_idx()) in
  sz < 0 ? (0 - 1) :
  let _z = gsd18_cset(a, 0, 0) in
  let _l = iterate(load_idx_step, 16384, 0, a + (_z & 0), buf, sz) in
  (_z + _l) & 0;

/// Compare one index entry during canonical SHA-16 lookup.
effect(mmap) fn lookup_step(st:int, i:int, a:int, sha:int) -> int =
  st >= 0 ? st :
  (memeq_b(a + a_entries() + i * 64, sha, 16) != 0 ? i : st);

/// Look up a 16-char SHA-256 prefix in the loaded stdlib index.
effect(mmap) fn lookup_sha16(a:int, sha:int) -> int =
  let n = cget(a, 0) in
  n <= 0 ? (0 - 1) : iterate(lookup_step, n, 0 - 1, a, sha);

// emit_index seen table
/// Probe one slot in the seen-function table.
effect(mmap) fn seen_find_step(st:int, i:int, a:int, sha:int) -> int =
  st >= 0 ? st :
  (memeq_b(a + a_seen() + i * 160, sha, 16) != 0 ? i : st);

/// Find an existing entry matching a signature hash in the seen table.
effect(mmap) fn seen_find(a:int, sha:int) -> int =
  let n = cget(a, 8) in
  n <= 0 ? (0 - 1) : iterate(seen_find_step, n, 0 - 1, a, sha);

/// Record a function signature in the seen table.
effect(mmap) fn seen_record(a:int, sha:int, base:int, blen:int, fnm:int, fnlen:int) -> int =
  let n = cget(a, 8) in
  n >= max_entries() ? 0 :
  let e = a + a_seen() + n * 160 in
  let _h = memcpy_b(e, sha, 16) in
  let ref = e + 24 in
  let bcap = blen < 64 ? blen : 64 in
  let _b = memcpy_b(ref, base, bcap) in
  let _c = buf_set_byte(ref, bcap, 58) in
  let fcap = fnlen < 68 ? fnlen : 68 in
  let _f = memcpy_b(ref + bcap + 1, fnm, fcap) in
  let rl = bcap + 1 + fcap in
  let _z = buf_set_byte(ref, rl, 0) in
  let _l = bslice_put_u64_le(e, 16, rl) in
  gsd18_cset(a, 8, n + 1) + ((_h + _b + _c + _f + _z + _l) & 0);

// emit_index_file statement processor
/// Emit an index TSV row for a single function statement.
effect(write, mmap) fn emit_stmt(a:int, stmt:int, slen:int, base:int, blen:int, stem_len:int) -> int =
  let fnp = find_sub3(stmt, slen, 102, 110, 32) in
  fnp < 0 ? 0 :
  let rest = stmt + fnp + 3 in let rlen = slen - fnp - 3 in
  let lp = gsd18_find_byte(rest, rlen, 40) in
  lp < 0 ? 0 :
  let rp_rel = gsd18_find_byte(rest + lp + 1, rlen - lp - 1, 41) in
  rp_rel < 0 ? 0 :
  let rp = lp + 1 + rp_rel in
  let ar_rel = find_sub2(rest + rp + 1, rlen - rp - 1, 45, 62) in
  ar_rel < 0 ? 0 :
  let ar = rp + 1 + ar_rel in
  let eq_rel = gsd18_find_byte(rest + ar + 2, rlen - ar - 2, 61) in
  eq_rel < 0 ? 0 :
  let eq = ar + 2 + eq_rel in
  let fnm = a + a_scratch() + 8192 in
  let fn_len = copy_nospace(rest, lp, fnm, 255) in
  let sig = a + a_sig_buf() in
  let _s0 = buf_set_byte(sig, 0, 40) in
  let pn = copy_nospace(rest + lp + 1, rp - lp - 1, sig + 1 + (_s0 & 0), max_sig() - 16) in
  let o1 = 1 + pn in
  let _s1 = buf_set_byte(sig, o1, 41) + buf_set_byte(sig, o1 + 1, 45) + buf_set_byte(sig, o1 + 2, 62) in
  let o2 = o1 + 3 in
  let ret_buf = a + a_scratch() + 8448 in
  let rn = copy_nospace(rest + ar + 2, eq - ar - 2, sig + o2 + (_s1 & 0), max_sig() - o2 - 16) in
  let _rc = memcpy_b(ret_buf, sig + o2, rn < 63 ? rn : 63) in
  let o3 = o2 + rn in
  let _s2 = buf_set_byte(sig + (_rc & 0), o3, 61) in
  let o4 = o3 + 1 in
  let b0 = rest + eq + 1 in
  let b_raw = rlen - eq - 1 in
  let bl0 = trim_l(b0, b_raw) in
  let br0 = w27_sdd_trim_r(b0 + bl0, b_raw - bl0) in
  (fn_len == 0 || rn == 0 || br0 == 0 || o4 + br0 >= max_sig()) ? 0 :
  let _bc = memcpy_b(sig + o4 + (_s2 & 0), b0 + bl0, br0) in
  let sig_len = o4 + br0 in
  let sha = a + a_scratch() + 8512 in
  let _sh = sha256_hex16(a, sig + (_bc & 0), sig_len, sha) in
  let si = seen_find(a + (_sh & 0), sha) in
  let _sr = si < 0 ? seen_record(a, sha, base, blen, fnm, fn_len) : 0 in
  let lb = a + a_scratch() + 8544 in
  let _w0 = gsd18_write_all(1, sha + (_sr & 0), 16) in
  let _w1 = gsd18_write_all(1, lb + (_w0 & 0), lit_tab_std(lb + (_w0 & 0))) in
  let _w2 = gsd18_write_all(1, base + (_w1 & 0), stem_len) in
  let _w3 = gsd18_write_all(1, lb + (_w2 & 0), lit_tab(lb + (_w2 & 0))) in
  let _w4 = gsd18_write_all(1, fnm + (_w3 & 0), fn_len) in
  let _w5 = gsd18_write_all(1, lb + (_w4 & 0), lit_tab(lb + (_w4 & 0))) in
  let _w6 = gsd18_write_all(1, ret_buf + (_w5 & 0), rn < 63 ? rn : 63) in
  let _w7 = gsd18_write_all(1, lb + (_w6 & 0), lit_tab(lb + (_w6 & 0))) in
  let _w8 = si < 0 ? gsd18_write_all(1, lb + (_w7 & 0), lit_dash(lb + (_w7 & 0))) :
    (let se = a + a_seen() + si * 160 + (_w7 & 0) in gsd18_write_all(1, se + 24, bslice_get_u64_le(se, 16))) in
  let _w9 = gsd18_write_all(1, lb + (_w8 & 0), lit_tab(lb + (_w8 & 0))) in
  let _w10 = gsd18_write_all(1, base + (_w9 & 0), blen) in
  let _w11 = gsd18_write_all(1, lb + (_w10 & 0), lit_nl(lb + (_w10 & 0))) in
  (_s0 + _s1 + _rc + _s2 + _bc + _sh + _sr + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11) & 0;

/// Iterate over function statements while emitting the index file.
effect(write, mmap) fn emit_loop_step(st:int, i:int, a:int, fl:int, flen:int, base:int, blen:int, stem_len:int) -> int =
  st >= flen ? st :
  let sc = gsd18_find_byte(fl + st, flen - st, 59) in
  let se = sc >= 0 ? (st + sc) : flen in
  let s0 = st + trim_l(fl + st, se - st) in
  let sn = w27_sdd_trim_r(fl + s0, se - s0) in
  let _e = sn > 0 ? emit_stmt(a, fl + s0, sn, base, blen, stem_len) : 0 in
  (sc >= 0 ? (st + sc + 1) : flen) + (_e & 0);

/// Scan a source file and emit its stdlib dedup index entries.
effect(openat, read, write, close, mmap) fn emit_index_file(a:int, path:int) -> int =
  let src = a + a_src_buf() in
  let sz = read_entire_file(path, src, max_src()) in
  sz < 0 ? (0 - 1) :
  let fl = a + a_flat_buf() in
  let flen = flatten_source(src, sz, fl) in
  let plen = w27_sdd_cstrlen(path) in
  let base = path_basename(path, plen) in
  let blen = w27_sdd_cstrlen(base) in
  let stem_len = (blen > 3 && buf_byte(base,blen-3)==46 && buf_byte(base,blen-2)==103 && buf_byte(base,blen-1)==115) ? (blen - 3) : blen in
  let _r = iterate(emit_loop_step, 16384, 0, a, fl, flen, base, blen, stem_len) in
  _r & 0;

// process_file (default & --json)
/// Check one function statement against the stdlib index for duplicates.
effect(write, mmap) fn proc_stmt(a:int, stmt:int, slen:int, json_mode:int) -> int =
  let fnp = find_sub3(stmt, slen, 102, 110, 32) in
  fnp < 0 ? 0 :
  let rest = stmt + fnp + 3 in let rlen = slen - fnp - 3 in
  let lp = gsd18_find_byte(rest, rlen, 40) in
  lp < 0 ? 0 :
  let rp_rel = gsd18_find_byte(rest + lp + 1, rlen - lp - 1, 41) in
  rp_rel < 0 ? 0 :
  let rp = lp + 1 + rp_rel in
  let ar_rel = find_sub2(rest + rp + 1, rlen - rp - 1, 45, 62) in
  ar_rel < 0 ? 0 :
  let ar = rp + 1 + ar_rel in
  let eq_rel = gsd18_find_byte(rest + ar + 2, rlen - ar - 2, 61) in
  eq_rel < 0 ? 0 :
  let eq = ar + 2 + eq_rel in
  let fnm = a + a_scratch() + 8192 in
  let fn_len = copy_nospace(rest, lp, fnm, 255) in
  let sig = a + a_sig_buf() in
  let _s0 = buf_set_byte(sig, 0, 40) in
  let pn = copy_nospace(rest + lp + 1, rp - lp - 1, sig + 1 + (_s0 & 0), max_sig() - 16) in
  let o1 = 1 + pn in
  let _s1 = buf_set_byte(sig, o1, 41) + buf_set_byte(sig, o1 + 1, 45) + buf_set_byte(sig, o1 + 2, 62) in
  let o2 = o1 + 3 in
  let rn = copy_nospace(rest + ar + 2, eq - ar - 2, sig + o2 + (_s1 & 0), max_sig() - o2 - 16) in
  let o3 = o2 + rn in
  let _s2 = buf_set_byte(sig, o3, 61) in
  let o4 = o3 + 1 in
  let b0 = rest + eq + 1 in
  let b_raw = rlen - eq - 1 in
  let bl0 = trim_l(b0, b_raw) in
  let br0 = w27_sdd_trim_r(b0 + bl0, b_raw - bl0) in
  (fn_len == 0 || rn == 0 || br0 == 0 || o4 + br0 >= max_sig()) ? 0 :
  let _bc = memcpy_b(sig + o4 + (_s2 & 0), b0 + bl0, br0) in
  let _ci = cinc(a + (_bc & 0), 24) in
  let sha = a + a_scratch() + 8512 in
  let _sh = sha256_hex16(a + (_ci & 0), sig, o4 + br0, sha) in
  let hi = lookup_sha16(a + (_sh & 0), sha) in
  hi < 0 ? 0 :
  let e = a + a_entries() + hi * 64 in
  let hcnt = cget(a, 32) in
  let lb = a + a_scratch() + 8544 in
  let _out = json_mode != 0 ? (
    let _cm = hcnt > 0 ? (let _x = buf_set_byte(lb, 0, 44) in gsd18_write_all(1, lb + (_x & 0), 1)) : 0 in
    let _j0a = gsd18_write_all(1, lb + (_cm & 0), lit_j_fn(lb + (_cm & 0))) in
    let _j0b = write_json_esc(1, a + (_j0a & 0), fnm, fn_len) in
    let _j1a = gsd18_write_all(1, lb + (_j0b & 0), lit_j_csha(lb + (_j0b & 0))) in
    let _j1b = gsd18_write_all(1, sha + (_j1a & 0), 16) in
    let _j2a = gsd18_write_all(1, lb + (_j1b & 0), lit_j_rmod(lb + (_j1b & 0))) in
    let _j2b = write_json_esc(1, a + (_j2a & 0), bslice_get_u64_le(e,16), bslice_get_u64_le(e,24)) in
    let _j3a = gsd18_write_all(1, lb + (_j2b & 0), lit_j_rfn(lb + (_j2b & 0))) in
    let _j3b = write_json_esc(1, a + (_j3a & 0), bslice_get_u64_le(e,32), bslice_get_u64_le(e,40)) in
    let _j4a = gsd18_write_all(1, lb + (_j3b & 0), lit_j_file(lb + (_j3b & 0))) in
    let _j4b = write_json_esc(1, a + (_j4a & 0), bslice_get_u64_le(e,48), bslice_get_u64_le(e,56)) in
    let _j5 = gsd18_write_all(1, lb + (_j4b & 0), lit_j_rb(lb + (_j4b & 0))) in
    _j5 & 0
  ) : (
    let _t0a = gsd18_write_all(1, lb, lit_hint_pfx(lb)) in
    let _t0b = gsd18_write_all(1, fnm + (_t0a & 0), fn_len) in
    let _t1a = gsd18_write_all(1, lb + (_t0b & 0), lit_csha(lb + (_t0b & 0))) in
    let _t1b = gsd18_write_all(1, sha + (_t1a & 0), 16) in
    let _t2a = gsd18_write_all(1, lb + (_t1b & 0), lit_reuse(lb + (_t1b & 0))) in
    let _t2b = gsd18_write_all(1, bslice_get_u64_le(e,16) + (_t2a & 0), bslice_get_u64_le(e,24)) in
    let _t3a = gsd18_write_all(1, lb + (_t2b & 0), lit_colon(lb + (_t2b & 0))) in
    let _t3b = gsd18_write_all(1, bslice_get_u64_le(e,32) + (_t3a & 0), bslice_get_u64_le(e,40)) in
    let _t4a = gsd18_write_all(1, lb + (_t3b & 0), lit_file_eq(lb + (_t3b & 0))) in
    let _t4b = gsd18_write_all(1, bslice_get_u64_le(e,48) + (_t4a & 0), bslice_get_u64_le(e,56)) in
    let _t5 = gsd18_write_all(1, lb + (_t4b & 0), lit_nl(lb + (_t4b & 0))) in
    _t5 & 0
  ) in
  let _hi = cinc(a, 32) in
  (_s0 + _s1 + _s2 + _bc + _ci + _sh + _out + _hi) & 0;

/// Iterate over function statements while checking a file.
effect(write, mmap) fn proc_loop_step(st:int, i:int, a:int, fl:int, flen:int, json_mode:int) -> int =
  st >= flen ? st :
  let sc = gsd18_find_byte(fl + st, flen - st, 59) in
  let se = sc >= 0 ? (st + sc) : flen in
  let s0 = st + trim_l(fl + st, se - st) in
  let sn = w27_sdd_trim_r(fl + s0, se - s0) in
  let _p = sn > 0 ? proc_stmt(a, fl + s0, sn, json_mode) : 0 in
  (sc >= 0 ? (st + sc + 1) : flen) + (_p & 0);

/// Analyze a single source file for stdlib duplicate functions.
effect(openat, read, write, close, mmap) fn process_file(a:int, path:int, json_mode:int) -> int =
  let src = a + a_src_buf() in
  let sz = read_entire_file(path, src, max_src()) in
  sz < 0 ? (0 - 1) :
  let fl = a + a_flat_buf() in
  let flen = flatten_source(src, sz, fl) in
  let _r = iterate(proc_loop_step, 16384, 0, a, fl, flen, json_mode) in
  _r & 0;

// ---- Alpha-renaming deduplication (gs_alpha_dedup.h) ----
/// Track delimiter nesting depth across a wrapped expression.
effect(mmap) fn wrap_depth_step(st:int, i:int, p:int) -> int =
  let ok = (st >> 32) & 1 in
  let d = st & 4294967295 in
  ok == 0 ? 0 :
  let c = buf_byte(p, i) in
  c == 40 ? ((1 << 32) | (d + 1)) :
  c == 41 ? (d <= 1 ? 0 : ((1 << 32) | (d - 1))) : st;

/// Unwrap surrounding parentheses from a constant body check.
effect(mmap) fn is_const_unwrap_step(st:int, i:int, base:int) -> int =
  let done = (st >> 60) & 1 in
  let s = (st >> 30) & 1073741823 in
  let e = st & 1073741823 in
  (done != 0 || s + 1 >= e || buf_byte(base, s) != 40 || buf_byte(base, e - 1) != 41) ? ((1 << 60) | st) :
  let w = iterate(wrap_depth_step, e - s - 1, (1 << 32), base + s) in
  (w >> 32) == 0 ? ((1 << 60) | st) :
  let s1 = s + 1 + trim_l(base + s + 1, e - s - 2) in
  let e1 = s1 + w27_sdd_trim_r(base + s1, (e - 1) - s1) in
  (s1 << 30) | e1;

/// Verify all bytes in a slice are decimal digits.
effect(mmap) fn all_digits_step(st:int, i:int, p:int) -> int = st == 0 ? 0 : w27_sdd_is_digit(buf_byte(p, i));

/// Verify all bytes in a slice are hexadecimal digits.
effect(mmap) fn all_hex_step(st:int, i:int, p:int) -> int = st == 0 ? 0 : w27_sdd_is_hex(buf_byte(p, i));

/// Verify all bytes in a slice are binary digits.
effect(mmap) fn all_bin_step(st:int, i:int, p:int) -> int = st == 0 ? 0 : ((buf_byte(p, i) == 48 || buf_byte(p, i) == 49) ? 1 : 0);

/// Check whether a function body is a pure constant literal.
effect(mmap) fn is_const_literal_fn(a:int, b0:int, blen:int) -> int =
  let r = iterate(is_const_unwrap_step, 16, blen, b0) in
  let s = (r >> 30) & 1073741823 in
  let e = r & 1073741823 in
  let n = e - s in
  n <= 0 ? 0 :
  let p = b0 + s in
  let lb = a + a_scratch() + 9000 in
  (n == 4 && memeq_b(p, lb, lit_true(lb)) != 0) ? 1 :
  (n == 5 && memeq_b(p, lb, lit_false(lb)) != 0) ? 1 :
  let q0 = (buf_byte(p, 0) == 45 && n > 1) ? 1 : 0 in
  let q = p + q0 in let qn = n - q0 in
  (qn > 2 && buf_byte(q, 0) == 48 && (buf_byte(q, 1) == 120 || buf_byte(q, 1) == 88)) ?
    iterate(all_hex_step, qn - 2, 1, q + 2) :
  (qn > 2 && buf_byte(q, 0) == 48 && (buf_byte(q, 1) == 98 || buf_byte(q, 1) == 66)) ?
    iterate(all_bin_step, qn - 2, 1, q + 2) :
  qn > 0 ? iterate(all_digits_step, qn, 1, q) : 0;

/// Scan a slice to detect any function call syntax.
effect(mmap) fn has_call_step(st:int, i:int, p:int) -> int =
  st != 0 ? 1 :
  (i > 0 && buf_byte(p, i) == 40 && is_ident_char(buf_byte(p, i - 1)) != 0) ? 1 : 0;

/// Count quote characters in a slice.
effect(mmap) fn cnt_q_step(st:int, i:int, p:int) -> int = st + (buf_byte(p, i) == 63 ? 1 : 0);

/// Measure the length of a contiguous identifier token.
effect(mmap) fn ident_len_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  is_ident_char(buf_byte(p, i)) != 0 ? (i + 1) : ((1 << 32) | i);

/// Measure the length of a contiguous decimal digit token.
effect(mmap) fn digit_len_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  w27_sdd_is_digit(buf_byte(p, i)) != 0 ? (i + 1) : ((1 << 32) | i);

/// Parse the argument expression of an ints_get call.
effect(mmap) fn ints_get_arg_step(st:int, i:int, p:int, e:int) -> int =
  let bad = (st >> 32) & 1 in
  let pos = (st >> 8) & 16777215 in
  let com = st & 255 in
  bad != 0 ? st :
  let p1 = pos + trim_l(p + pos, e - pos) in
  p1 >= e ? st :
  buf_byte(p, p1) != 44 ? ((1 << 32) | st) :
  let p2 = p1 + 1 + trim_l(p + p1 + 1, e - p1 - 1) in
  let p3 = (p2 < e && buf_byte(p, p2) == 45) ? (p2 + 1) : p2 in
  let dl = iterate(digit_len_step, e - p3, 0, p + p3) & 4294967295 in
  dl == 0 ? ((1 << 32) | st) :
  ((p3 + dl) << 8) | (com + 1);

effect(mmap)

/// Check whether a body matches a trivial ints_get wrapper.
fn check_ints_get(a:int, p:int, n:int) -> int =
  let lb = a + a_scratch() + 9000 in
  (n < 14 || memeq_b(p, lb, lit_ints_get(lb)) == 0 || buf_byte(p, n - 1) != 41) ? 0 :
  let e = n - 1 in
  let i0 = 9 + trim_l(p + 9, e - 9) in
  let id_len = iterate(ident_len_step, e - i0, 0, p + i0) & 4294967295 in
  id_len == 0 ? 0 :
  let r = iterate(ints_get_arg_step, 4, (i0 + id_len) << 8, p, e) in
  ((r & 255) == 2 && (r >> 32) == 0 && (r >> 8 & 16777215) >= e) ? 1 : 0;

/// Check whether a function body is a trivial scalar wrapper.
effect(mmap) fn is_trivial_scalar_fn(a:int, p:int, n:int) -> int =
  (n == 0 || n > 72) ? 0 :
  check_ints_get(a, p, n) != 0 ? 1 :
  iterate(has_call_step, n, 0, p) != 0 ? 0 :
  let hq = iterate(cnt_q_step, n, 0, p) in
  let t = w27_sdd_trim_r(p, n) in
  let lb = a + a_scratch() + 9000 in
  (hq == 1 && n >= 5 && t >= 5 && (memeq_b(p + t - 5, lb, lit_t10_sp(lb)) != 0 || memeq_b(p + t - 5, lb, lit_t01_sp(lb)) != 0)) ? 1 :
  (hq == 1 && n >= 5 && t >= 3 && (memeq_b(p + t - 3, lb, lit_t10(lb)) != 0 || memeq_b(p + t - 3, lb, lit_t01(lb)) != 0)) ? 1 :
  (n <= 40 && hq <= 1) ? 1 : 0;

/// Append a normalized parameter token to the signature buffer.
effect(mmap) fn append_ptok(out:int, len:int, cap:int, idx:int) -> int =
  len + 4 >= cap ? len :
  let _0 = buf_set_byte(out, len, 36) in
  idx >= 10 ? (
    let _1 = buf_set_byte(out, len + 1, 48 + (idx / 10)) in
    let _2 = buf_set_byte(out, len + 2, 48 + (idx % 10)) in
    len + 3 + ((_0 + _1 + _2) & 0)
  ) : (
    let _1 = buf_set_byte(out, len + 1, 48 + idx) in
    len + 2 + ((_0 + _1) & 0)
  );

/// Find the end offset of a parameter segment.
effect(mmap) fn seg_end_step(st:int, i:int, p:int) -> int =
  (st >> 40) != 0 ? st :
  let d = (st >> 32) & 255 in
  let c = buf_byte(p, i) in
  (c == 40 || c == 91 || c == 60) ? (((d + 1) << 32) | (i + 1)) :
  (c == 41 || c == 93 || c == 62) ? (((d > 0 ? (d - 1) : 0) << 32) | (i + 1)) :
  (c == 44 && d == 0) ? ((1 << 40) | (d << 32) | i) :
  ((d << 32) | (i + 1));

/// Extract and register one parameter name for alpha normalization.
effect(mmap) fn alpha_param_step(st:int, i:int, a:int, lp1:int, plen:int, out:int, cap:int) -> int =
  let pos = (st >> 32) & 16777215 in
  let olen = st & 16777215 in
  pos >= plen ? st :
  let p0 = pos + trim_l(lp1 + pos, plen - pos) in
  p0 >= plen ? ((plen << 32) | olen) :
  let se_r = iterate(seg_end_step, plen - p0, 0, lp1 + p0) in
  let se_l = se_r & 4294967295 in
  let seg_p = lp1 + p0 in
  let seg_e = w27_sdd_trim_r(seg_p, se_l) in
  let npos = (p0 + se_l < plen && buf_byte(lp1, p0 + se_l) == 44) ? (p0 + se_l + 1) : (p0 + se_l) in
  seg_e <= 0 ? ((npos << 32) | olen) :
  let col = gsd18_find_byte(seg_p, seg_e, 58) in
  let nend = w27_sdd_trim_r(seg_p, col >= 0 ? col : seg_e) in
  let np = cget(a, 136) in
  let o1 = (np > 0 && olen + 1 < cap) ? (let _c = buf_set_byte(out, olen, 44) in olen + 1 + (_c & 0)) : olen in
  let o2 = (np < max_alpha_p() && nend > 0 && gsd18_is_ident_start(buf_byte(seg_p, 0)) != 0) ? (
    let nl = nend < 63 ? nend : 63 in
    let pe = a + a_alpha_pn() + np * 72 in
    let _pl = bslice_put_u64_le(pe, 0, nl) in
    let _pc = memcpy_b(pe + 8 + (_pl & 0), seg_p, nl) in
    let _pz = buf_set_byte(pe + 8 + (_pc & 0), nl, 0) in
    let ot = append_ptok(out + (_pz & 0), o1, cap, np) in
    let _np = gsd18_cset(a + (_pz & 0), 136, np + 1) in
    let ot2 = col >= 0 ? (ot + copy_nospace(seg_p + col, seg_e - col, out + ot + (_np & 0), cap - ot - 2)) : (ot + (_np & 0)) in
    ot2
  ) : (
    o1 + copy_nospace(seg_p, seg_e, out + o1, cap - o1 - 2)
  ) in
  (npos << 32) | o2;

/// Check whether an identifier matches a registered parameter name.
effect(mmap) fn alpha_match_param_step(st:int, i:int, a:int, idp:int, idl:int) -> int =
  st >= 0 ? st :
  let pe = a + a_alpha_pn() + i * 72 in
  (bslice_get_u64_le(pe, 0) == idl && memeq_b(pe + 8, idp, idl) != 0) ? i : st;

/// Copy a string literal unchanged during alpha normalization.
effect(mmap) fn alpha_str_step(st:int, i:int, bp:int, blen:int, out:int, cap:int, qch:int) -> int =
  let done = (st >> 60) & 1 in
  let pos = (st >> 30) & 16777215 in
  let olen = st & 16777215 in
  let esc = (st >> 58) & 1 in
  (done != 0 || pos >= blen || olen + 4 >= cap) ? ((1 << 60) | st) :
  let c = buf_byte(bp, pos) in
  let _w = buf_set_byte(out, olen, c) in
  esc != 0 ? (((pos + 1) << 30) | (olen + 1) + (_w & 0)) :
  c == 92 ? ((1 << 58) | ((pos + 1) << 30) | (olen + 1) + (_w & 0)) :
  c == qch ? ((1 << 60) | ((pos + 1) << 30) | (olen + 1) + (_w & 0)) :
  (((pos + 1) << 30) | (olen + 1) + (_w & 0));

/// Normalize identifiers and whitespace in a function body.
effect(mmap) fn alpha_body_step(st:int, i:int, a:int, bp:int, blen:int, out:int, cap:int) -> int =
  let pns = (st >> 48) & 255 in
  let pos = (st >> 24) & 16777215 in
  let olen = st & 16777215 in
  (pos >= blen || olen + 8 >= cap) ? st :
  let c = buf_byte(bp, pos) in
  c == 32 ? ((pns << 48) | ((pos + 1) << 24) | olen) :
  (c == 34 || c == 39) ? (
    let _q0 = buf_set_byte(out, olen, c) in
    let sr = iterate(alpha_str_step, blen - pos, ((pos + 1) << 30) | (olen + 1), bp, blen, out, cap, c) in
    let npos = (sr >> 30) & 16777215 in
    let nolen = sr & 16777215 in
    (c << 48) | (npos << 24) | (nolen + (_q0 & 0))
  ) :
  gsd18_is_ident_start(c) != 0 ? (
    let idl = iterate(ident_len_step, (blen - pos) < 128 ? (blen - pos) : 128, 0, bp + pos) & 4294967295 in
    let np = cget(a, 136) in
    let m = (pns != 46 && np > 0) ? iterate(alpha_match_param_step, np, 0 - 1, a, bp + pos, idl) : (0 - 1) in
    let nolen = m >= 0 ? append_ptok(out, olen, cap, m) :
      (let _mc = memcpy_b(out + olen, bp + pos, idl < (cap - olen - 2) ? idl : (cap - olen - 2)) in
       olen + (idl < (cap - olen - 2) ? idl : (cap - olen - 2)) + (_mc & 0)) in
    let lastc = buf_byte(bp, pos + idl - 1) in
    (lastc << 48) | ((pos + idl) << 24) | nolen
  ) :
  (let _w = buf_set_byte(out, olen, c) in
   (c << 48) | ((pos + 1) << 24) | (olen + 1 + (_w & 0)));

/// Build an alpha-normalized canonical signature for a function.
effect(mmap) fn build_alpha_sig(a:int, rest:int, lp:int, rp:int, ar:int, eq:int, b0:int, blen:int, out:int, cap:int) -> int =
  let _zn = gsd18_cset(a, 136, 0) in
  let _o0 = buf_set_byte(out + (_zn & 0), 0, 40) in
  let pr = iterate(alpha_param_step, 64, 1, a, rest + lp + 1, rp - lp - 1, out + (_o0 & 0), cap) in
  let o1 = pr & 16777215 in
  o1 + 4 >= cap ? 0 :
  let _o1a = buf_set_byte(out, o1, 41) in
  let _o1b = buf_set_byte(out + (_o1a & 0), o1 + 1, 45) in
  let _o1c = buf_set_byte(out + (_o1b & 0), o1 + 2, 62) in
  let o2 = o1 + 3 in
  let rn = copy_nospace(rest + ar + 2, eq - ar - 2, out + o2 + (_o1c & 0), cap - o2 - 4) in
  let o3 = o2 + rn in
  let _o2 = buf_set_byte(out, o3, 61) in
  let o4 = o3 + 1 in
  let br = iterate(alpha_body_step, blen, o4, a, b0, blen, out + (_o2 & 0), cap) in
  let o5 = br & 16777215 in
  let _zz = buf_set_byte(out, o5, 0) in
  o5 + (_zz & 0);

// alpha_seen table (stride 224)
/// Probe one slot in the alpha-normalized duplicate table.
effect(mmap) fn alpha_find_step(st:int, i:int, a:int, sha:int) -> int =
  st >= 0 ? st :
  (memeq_b(a + a_alpha_seen() + i * 224, sha, 16) != 0 ? i : st);

/// Find an existing entry matching an alpha-normalized signature.
effect(mmap) fn alpha_find(a:int, sha:int) -> int =
  let n = cget(a, 16) in
  n <= 0 ? (0 - 1) : iterate(alpha_find_step, n, 0 - 1, a, sha);

/// Record a function under its alpha-normalized signature.
effect(mmap) fn alpha_record(a:int, sha:int, path:int, plen:int, fnm:int, fnlen:int) -> int =
  let n = cget(a, 16) in
  n >= max_entries() ? 0 :
  let e = a + a_alpha_seen() + n * 224 in
  let _h = memcpy_b(e, sha, 16) in
  let _d = bslice_put_u64_le(e, 24, 0) in
  let ref = e + 32 in
  let pcap = plen < 120 ? plen : 120 in
  let _p = memcpy_b(ref, path, pcap) in
  let _c = buf_set_byte(ref, pcap, 58) in
  let fcap = fnlen < 68 ? fnlen : 68 in
  let _f = memcpy_b(ref + pcap + 1, fnm, fcap) in
  let rl = pcap + 1 + fcap in
  let _z = buf_set_byte(ref, rl, 0) in
  let _l = bslice_put_u64_le(e, 16, rl) in
  gsd18_cset(a, 16, n + 1) + ((_h + _d + _p + _c + _f + _z + _l) & 0);

/// Analyze one function statement in alpha-duplicate mode.
effect(write, mmap) fn alpha_stmt(a:int, stmt:int, slen:int, path:int, plen:int, qsc:int) -> int =
  let quiet = qsc & 1 in
  let sconst = (qsc >> 1) & 1 in
  let striv = (qsc >> 2) & 1 in
  let fnp = find_sub3(stmt, slen, 102, 110, 32) in
  fnp < 0 ? 0 :
  let rest = stmt + fnp + 3 in let rlen = slen - fnp - 3 in
  let lp = gsd18_find_byte(rest, rlen, 40) in
  lp < 0 ? 0 :
  let rp_rel = gsd18_find_byte(rest + lp + 1, rlen - lp - 1, 41) in
  rp_rel < 0 ? 0 :
  let rp = lp + 1 + rp_rel in
  let ar_rel = find_sub2(rest + rp + 1, rlen - rp - 1, 45, 62) in
  ar_rel < 0 ? 0 :
  let ar = rp + 1 + ar_rel in
  let eq_rel = w27_sdd_find_body_eq(rest + ar + 2, rlen - ar - 2) in
  eq_rel < 0 ? 0 :
  let eq = ar + 2 + eq_rel in
  let fnm = a + a_scratch() + 8192 in
  let fn_len = copy_nospace(rest, lp, fnm, 255) in
  let b0 = rest + eq + 1 in let braw = rlen - eq - 1 in
  let bl0 = trim_l(b0, braw) in
  let br0 = w27_sdd_trim_r(b0 + bl0, braw - bl0) in
  (fn_len == 0 || br0 == 0) ? 0 :
  let ic = sconst != 0 ? is_const_literal_fn(a, b0 + bl0, br0) : 0 in
  let it = (ic == 0 && striv != 0) ? is_trivial_scalar_fn(a, b0 + bl0, br0) : 0 in
  ic != 0 ? (cinc(a, 48) & 0) :
  it != 0 ? (cinc(a, 56) & 0) :
  let sig = a + a_sig_buf() in
  let sl = build_alpha_sig(a, rest, lp, rp, ar, eq, b0 + bl0, br0, sig, max_sig()) in
  sl == 0 ? 0 :
  let _ft = cinc(a, 40) in
  let sha = a + a_scratch() + 8512 in
  let _sh = sha256_hex16(a + (_ft & 0), sig, sl, sha) in
  let si = alpha_find(a + (_sh & 0), sha) in
  si < 0 ? (alpha_record(a + ((_ft + _sh) & 0), sha, path, plen, fnm, fn_len) & 0) :
  let _dc = cinc(a + ((_ft + _sh) & 0), 72) in
  let e = a + a_alpha_seen() + si * 224 + (_dc & 0) in
  let _dg = bslice_get_u64_le(e, 24) == 0 ? (bslice_put_u64_le(e, 24, 1) + cinc(a, 64)) : 0 in
  let pr = cget(a + (_dg & 0), 80) in
  let lb = a + a_scratch() + 8544 in
  let _po = (quiet == 0 && pr < 20) ? (
    let _w0a = gsd18_write_all(1, lb, lit_sem_dup(lb)) in
    let _w0b = gsd18_write_all(1, sha + (_w0a & 0), 16) in
    let _w1a = gsd18_write_all(1, lb + (_w0b & 0), lit_sp_first(lb + (_w0b & 0))) in
    let _w1b = gsd18_write_all(1, e + 32 + (_w1a & 0), bslice_get_u64_le(e, 16)) in
    let _w2a = gsd18_write_all(1, lb + (_w1b & 0), lit_sp_dup(lb + (_w1b & 0))) in
    let _w2b = gsd18_write_all(1, path + (_w2a & 0), plen) in
    let _w3a = gsd18_write_all(1, lb + (_w2b & 0), lit_colon(lb + (_w2b & 0))) in
    let _w3b = gsd18_write_all(1, fnm + (_w3a & 0), fn_len) in
    let _w3c = gsd18_write_all(1, lb + (_w3b & 0), lit_nl(lb + (_w3b & 0))) in
    cinc(a + (_w3c & 0), 80)
  ) : 0 in
  _po & 0;

/// Iterate over statements during alpha-duplicate checking.
effect(write, mmap) fn alpha_loop_step(st:int, i:int, a:int, fl:int, flen:int) -> int =
  st >= flen ? st :
  let sc = gsd18_find_byte(fl + st, flen - st, 59) in
  let se = sc >= 0 ? (st + sc) : flen in
  let s0 = st + trim_l(fl + st, se - st) in
  let sn = w27_sdd_trim_r(fl + s0, se - s0) in
  let path = cget(a, 192) in
  let plen = cget(a, 200) in
  let qsc = cget(a, 208) in
  let _p = sn > 0 ? alpha_stmt(a, fl + s0, sn, path, plen, qsc) : 0 in
  (sc >= 0 ? (st + sc + 1) : flen) + (_p & 0);

/// Run alpha-duplicate analysis on a single source file.
effect(openat, read, write, close, mmap) fn alpha_check_file(a:int, path:int, quiet:int, sconst:int, striv:int) -> int =
  let src = a + a_src_buf() in
  let sz = read_entire_file(path, src, max_src()) in
  sz < 0 ? (0 - 1) :
  let fl = a + a_flat_buf() in
  let flen = flatten_source(src, sz, fl) in
  let plen = w27_sdd_cstrlen(path) in
  let qsc = (quiet & 1) | ((sconst & 1) << 1) | ((striv & 1) << 2) in
  let _c0 = gsd18_cset(a, 192, path) in
  let _c1 = gsd18_cset(a + (_c0 & 0), 200, plen) in
  let _c2 = gsd18_cset(a + (_c1 & 0), 208, qsc) in
  let _r = iterate(alpha_loop_step, 16384, 0, a + (_c2 & 0), fl, flen) in
  _r & 0;

/// Iterate over all target files in alpha-duplicate mode.
effect(openat, read, write, close, mmap) fn alpha_files_step(st:int, i:int, a:int, quiet:int, sconst:int, striv:int) -> int =
  st != 0 ? st :
  let fp = bslice_get_u64_le(a + a_files(), i * 8) in
  alpha_check_file(a, fp, quiet, sconst, striv) != 0 ? (i + 1) : 0;

/// Execute alpha-normalized duplicate detection across targets.
effect(openat, read, write, close, mmap) fn run_alpha_mode(a:int, nfiles:int, flags:int) -> int =
  let sconst = (flags >> 6) & 1 in
  let striv = (flags >> 7) & 1 in
  let quiet = (flags >> 8) & 1 in
  let strict = flags & 1 in
  let has_md = (flags >> 9) & 1 in
  let max_d = cget(a, 152) in
  let bad = iterate(alpha_files_step, nfiles, 0, a, quiet, sconst, striv) in
  let lb = a + a_scratch() + 9200 in
  bad != 0 ? (
    let fp = bslice_get_u64_le(a + a_files(), (bad - 1) * 8) in
    let _e0 = gsd18_write_all(2, lb, lit_sem_mtgt(lb)) in
    let _e1 = gsd18_write_cstr(2, fp + (_e0 & 0)) in
    let _e2 = gsd18_write_all(2, lb + (_e1 & 0), lit_nl(lb + (_e1 & 0))) in
    2 + (_e2 & 0)
  ) :
  let dc = cget(a, 72) in
  let over = (has_md != 0 && dc > max_d) ? 1 : ((strict != 0 && dc > 0) ? 1 : 0) in
  let fd = over != 0 ? 2 : 1 in
  let _0a = gsd18_write_all(fd, lb, over != 0 ? lit_sem_fail(lb) : lit_sem_pass(lb)) in
  let _0b = gsd18_write_u64(fd, a + (_0a & 0), nfiles) in
  let _1a = gsd18_write_all(fd, lb + (_0b & 0), lit_sp_fns(lb + (_0b & 0))) in
  let _1b = gsd18_write_u64(fd, a + (_1a & 0), cget(a, 40)) in
  let _2a = gsd18_write_all(fd, lb + (_1b & 0), lit_sp_dgrp(lb + (_1b & 0))) in
  let _2b = gsd18_write_u64(fd, a + (_2a & 0), cget(a, 64)) in
  let _3a = gsd18_write_all(fd, lb + (_2b & 0), lit_sp_dcnt(lb + (_2b & 0))) in
  let _3b = gsd18_write_u64(fd, a + (_3a & 0), dc) in
  let _4 = has_md != 0 ? (let _4a = gsd18_write_all(fd, lb + (_3b & 0), lit_sp_mdup(lb + (_3b & 0))) in gsd18_write_u64(fd, a + (_4a & 0), max_d)) : _3b in
  let _5 = gsd18_write_all(fd, lb + (_4 & 0), lit_sp_anorm(lb + (_4 & 0))) in
  let _6 = (over == 0 && sconst != 0) ? (let _6a = gsd18_write_all(1, lb + (_5 & 0), lit_sp_cskip(lb + (_5 & 0))) in gsd18_write_u64(1, a + (_6a & 0), cget(a, 48))) : _5 in
  let _7 = (over == 0 && striv != 0) ? (let _7a = gsd18_write_all(1, lb + (_6 & 0), lit_sp_tskip(lb + (_6 & 0))) in gsd18_write_u64(1, a + (_7a & 0), cget(a, 56))) : _6 in
  let _8 = gsd18_write_all(fd, lb + (_7 & 0), lit_sp_zlib(lb + (_7 & 0))) in
  (over != 0 ? 1 : 0) + (_8 & 0);

// ---- Autofix mode ----
/// Skip whitespace and separators in a parameter list.
effect(mmap) fn skip_psep_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  let c = buf_byte(p, st) in
  (c == 32 || c == 9 || c == 10 || c == 13 || c == 44) ? (st + 1) : ((1 << 32) | st);

/// Extract one parameter name into the parameter buffer.
effect(mmap) fn extract_pnames_step(st:int, i:int, p:int, plen:int, out:int, cap:int) -> int =
  let bad = (st >> 60) & 1 in
  let first = (st >> 59) & 1 in
  let pos = (st >> 24) & 16777215 in
  let w = st & 16777215 in
  (bad != 0 || pos >= plen) ? st :
  let p1 = iterate(skip_psep_step, (plen - pos) < 64 ? (plen - pos) : 64, pos, p) & 4294967295 in
  p1 >= plen ? ((first << 59) | (plen << 24) | w) :
  let nl = iterate(ident_len_step, (plen - p1) < 128 ? (plen - p1) : 128, 0, p + p1) & 4294967295 in
  nl == 0 ? (1 << 60) :
  let w1 = first == 0 ? (
    w + 2 >= cap ? (0 - 1) :
    (let _c = buf_set_byte(out, w, 44) + buf_set_byte(out, w + 1, 32) in w + 2 + (_c & 0))
  ) : w in
  (w1 < 0 || w1 + nl >= cap) ? (1 << 60) :
  let _mc = memcpy_b(out + w1, p + p1, nl) in
  let nextc = gsd18_find_byte(p + p1 + nl, plen - p1 - nl, 44) in
  let npos = nextc >= 0 ? (p1 + nl + nextc) : plen in
  (npos << 24) | (w1 + nl + (_mc & 0));

/// Extract all parameter names from a function signature.
effect(mmap) fn extract_pnames(p:int, plen:int, out:int, cap:int) -> int =
  let r = iterate(extract_pnames_step, 64, (1 << 59), p, plen, out, cap) in
  ((r >> 60) & 1) != 0 ? (0 - 1) :
  let w = r & 16777215 in
  let _z = buf_set_byte(out, w, 0) in
  w + (_z & 0);

/// Skip horizontal whitespace (spaces and tabs).
effect(mmap) fn w27_sdd_skip_hws_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  let c = buf_byte(p, i) in
  (c == 32 || c == 9) ? (i + 1) : ((1 << 32) | i);

/// Scan one line to check if an import statement is already present.
effect(mmap) fn has_import_step(st:int, i:int, buf:int, n:int, modp:int, modl:int, lb:int) -> int =
  let found = (st >> 32) & 1 in
  let pos = st & 4294967295 in
  (found != 0 || pos >= n) ? st :
  let p1 = pos + (iterate(w27_sdd_skip_hws_step, (n - pos) < 64 ? (n - pos) : 64, 0, buf + pos) & 4294967295) in
  let ok = (p1 + 7 + modl <= n && memeq_b(buf + p1, lb, 7) != 0) ? (
    let p2 = p1 + 7 + (iterate(w27_sdd_skip_hws_step, (n - p1 - 7) < 64 ? (n - p1 - 7) : 64, 0, buf + p1 + 7) & 4294967295) in
    (p2 + modl <= n && memeq_b(buf + p2, modp, modl) != 0) ? (
      let p3 = p2 + modl + (iterate(w27_sdd_skip_hws_step, (n - p2 - modl) < 64 ? (n - p2 - modl) : 64, 0, buf + p2 + modl) & 4294967295) in
      (p3 < n && buf_byte(buf, p3) == 59) ? 1 : 0
    ) : 0
  ) : 0 in
  let nl = gsd18_find_byte(buf + pos, n - pos, 10) in
  ok != 0 ? (1 << 32) : (nl >= 0 ? (pos + nl + 1) : n);

/// Check whether a source buffer already imports a given module.
effect(mmap) fn has_import_line(a:int, buf:int, n:int, modp:int, modl:int) -> int =
  let lb = a + a_scratch() + 9400 in
  let _il = lit_import_pfx(lb) in
  ((iterate(has_import_step, 4096, 0, buf, n, modp, modl, lb + (_il & 0)) >> 32) & 1);

/// Check whether a target path matches an index entry's module path.
effect(mmap) fn path_matches_entry(path:int, efile:int, eflen:int) -> int =
  let plen = w27_sdd_cstrlen(path) in
  (plen == eflen && memeq_b(path, efile, eflen) != 0) ? 1 :
  (plen > eflen && buf_byte(path, plen - eflen - 1) == 47 && memeq_b(path + plen - eflen, efile, eflen) != 0) ? 1 : 0;

/// Atomically write autofixed output via temp file, fsync, and rename.
effect(openat, write, fsync, close, rename, unlinkat, mmap) fn write_file_atomic_af(a:int, path:int, data:int, len:int) -> int =
  let plen = w27_sdd_cstrlen(path) in
  plen + 16 >= 1024 ? (0 - 1) :
  let tmp = a + a_tmp_path() in
  let lb = a + a_scratch() + 9400 in
  let _c0 = memcpy_b(tmp, path, plen) in
  let sl = lit_af_suf(lb) in
  let _c1 = memcpy_b(tmp + plen, lb, sl) in
  let _z0 = buf_set_byte(tmp, plen + sl, 0) in
  let _u0 = w27_sdd_fx_unlink(tmp + ((_c0 + _c1 + _z0) & 0)) in
  let fd = fx_open_wf(tmp + (_u0 & 0)) in
  fd < 0 ? (0 - 1) :
  let w = gsd18_write_all(fd, data, len) in
  let _fs = w >= 0 ? fx_fsync(fd) : 0 in
  let _cl = w27_sdd_fx_close(fd) in
  w < 0 ? (let _u1 = w27_sdd_fx_unlink(tmp + ((_fs + _cl) & 0)) in (0 - 1) + (_u1 & 0)) :
  let rn = fx_rename(tmp + ((_fs + _cl) & 0), path) in
  rn < 0 ? (let _u2 = w27_sdd_fx_unlink(tmp) in (0 - 1) + (_u2 & 0)) : 0;

/// Find the terminating semicolon of a statement.
effect(mmap) fn find_stmt_semi_step(st:int, i:int, src:int, n:int) -> int =
  let done = (st >> 48) & 1 in
  let cmt = (st >> 47) & 1 in
  let pos = st & 16777215 in
  (done != 0 || pos >= n) ? st :
  let c = buf_byte(src, pos) in
  cmt != 0 ? (c == 10 ? (pos + 1) : ((1 << 47) | (pos + 1))) :
  (c == 47 && pos + 1 < n && buf_byte(src, pos + 1) == 47) ? ((1 << 47) | (pos + 2)) :
  c == 59 ? ((1 << 48) | pos) : (pos + 1);

/// Check whether a module path is already recorded in the edit list.
effect(mmap) fn mod_exists_step(st:int, i:int, a:int, modp:int, modl:int) -> int =
  st != 0 ? 1 :
  let mp = a + a_af_mods() + i * 16 in
  (bslice_get_u64_le(mp, 8) == modl && memeq_b(bslice_get_u64_le(mp, 0), modp, modl) != 0) ? 1 : 0;

/// Plan an autofix replacement for a matched duplicate function.
effect(write, mmap) fn af_handle_fn(a:int, src:int, n:int, fn_start:int, stmt_end:int, path:int, dry_run:int, sconst:int) -> int =
  let fl = a + a_flat_buf() in
  let raw_len = stmt_end + 1 - fn_start in
  let flen0 = flatten_source(src + fn_start, raw_len, fl) in
  let flen = w27_sdd_trim_r(fl, flen0) in
  let flen2 = (flen > 0 && buf_byte(fl, flen - 1) == 59) ? w27_sdd_trim_r(fl, flen - 1) : flen in
  let lb = a + a_scratch() + 9500 in
  (flen2 < 6 || memeq_b(fl, lb, lit_fn_pfx(lb)) == 0) ? 0 :
  let lp_r = gsd18_find_byte(fl + 3, flen2 - 3, 40) in
  lp_r < 0 ? 0 :
  let lp = 3 + lp_r in
  let rp_r = gsd18_find_byte(fl + lp + 1, flen2 - lp - 1, 41) in
  rp_r < 0 ? 0 :
  let rp = lp + 1 + rp_r in
  let ar_r = find_sub2(fl + rp + 1, flen2 - rp - 1, 45, 62) in
  ar_r < 0 ? 0 :
  let ar = rp + 1 + ar_r in
  let eq_r = w27_sdd_find_body_eq(fl + ar + 2, flen2 - ar - 2) in
  eq_r < 0 ? 0 :
  let eq = ar + 2 + eq_r in
  let fn0 = 3 + trim_l(fl + 3, lp - 3) in
  let fnl = w27_sdd_trim_r(fl + fn0, lp - fn0) in
  let p_start = fl + lp + 1 in let p_len = rp - lp - 1 in
  let r0 = ar + 2 + trim_l(fl + ar + 2, eq - ar - 2) in
  let rl = w27_sdd_trim_r(fl + r0, eq - r0) in
  let b0 = eq + 1 + trim_l(fl + eq + 1, flen2 - eq - 1) in
  let bl = w27_sdd_trim_r(fl + b0, flen2 - b0) in
  (fnl == 0 || rl == 0 || bl == 0) ? 0 :
  (sconst != 0 && is_const_literal_fn(a, fl + b0, bl) != 0) ? cinc(a, 112) :
  let _ac = cinc(a, 88) in
  let sig = a + a_sig_buf() in
  let _s0 = buf_set_byte(sig, 0, 40) in
  let pn = copy_nospace(p_start, p_len, sig + 1, max_sig() - 16) in
  let o1 = 1 + pn in
  let _s1 = buf_set_byte(sig, o1, 41) + buf_set_byte(sig, o1 + 1, 45) + buf_set_byte(sig, o1 + 2, 62) in
  let o2 = o1 + 3 in
  let rn = copy_nospace(fl + r0, rl, sig + o2, max_sig() - o2 - 16) in
  let o3 = o2 + rn in
  let _s2 = buf_set_byte(sig, o3, 61) in
  let o4 = o3 + 1 in
  let _bc = memcpy_b(sig + o4, fl + b0, bl) in
  let sha = a + a_scratch() + 9600 in
  let _sh = sha256_hex16(a, sig, o4 + bl, sha) in
  let hi = lookup_sha16(a, sha) in
  let ned = cget(a, 120) in
  (hi < 0 || ned >= max_af_edits()) ? ((_ac + _s0 + _s1 + _s2 + _bc + _sh) & 0) :
  let e = a + a_entries() + hi * 64 in
  path_matches_entry(path, bslice_get_u64_le(e, 48), bslice_get_u64_le(e, 56)) != 0 ? ((_ac + _s0 + _s1 + _s2 + _bc + _sh) & 0) :
  let pnb = a + a_pnames_buf() in
  let pnl = extract_pnames(p_start, p_len, pnb, 512) in
  pnl < 0 ? ((_ac + _s0 + _s1 + _s2 + _bc + _sh) & 0) :
  let ed = a + a_af_edits() + ned * 2240 in
  let fc = fnl < 127 ? fnl : 127 in
  let _e0 = bslice_put_u64_le(ed, 0, fn_start) + bslice_put_u64_le(ed, 8, stmt_end + 1) + bslice_put_u64_le(ed, 16, hi) + bslice_put_u64_le(ed, 24, fc) in
  let _e1 = memcpy_b(ed + 40, fl + fn0, fc) + buf_set_byte(ed + 40, fc, 0) in
  let hfn_p = bslice_get_u64_le(e, 32) in let hfn_l = bslice_get_u64_le(e, 40) in
  let fwd_len = (fc == hfn_l && memeq_b(fl + fn0, hfn_p, fc) != 0) ? 0 : (
    let fw = ed + 168 in
    let _f0 = memcpy_b(fw, lb, lit_fn_pfx(lb)) in
    let _f1 = memcpy_b(fw + 3, fl + fn0, fc) in
    let o_p = 3 + fc in
    let _f2 = buf_set_byte(fw, o_p, 40) in
    let _f3 = memcpy_b(fw + o_p + 1, p_start, p_len) in
    let o_m = o_p + 1 + p_len in
    let _f4 = memcpy_b(fw + o_m, lb, lit_arrow_sp(lb)) in
    let o_r = o_m + 5 in
    let _f5 = memcpy_b(fw + o_r, fl + r0, rl) in
    let o_e = o_r + rl in
    let _f6 = memcpy_b(fw + o_e, lb, lit_eq_sp(lb)) in
    let o_h = o_e + 3 in
    let _f7 = memcpy_b(fw + o_h, hfn_p, hfn_l) in
    let o_hp = o_h + hfn_l in
    let _f8 = buf_set_byte(fw, o_hp, 40) in
    let _f9 = memcpy_b(fw + o_hp + 1, pnb, pnl) in
    let o_z = o_hp + 1 + pnl in
    let _fa = buf_set_byte(fw, o_z, 41) + buf_set_byte(fw, o_z + 1, 59) + buf_set_byte(fw, o_z + 2, 0) in
    (o_z + 2) + ((_f0 + _f1 + _f2 + _f3 + _f4 + _f5 + _f6 + _f7 + _f8 + _f9 + _fa) & 0)
  ) in
  let _fl = bslice_put_u64_le(ed, 32, fwd_len) in
  let modp = bslice_get_u64_le(e, 16) in let modl = bslice_get_u64_le(e, 24) in
  let nadd = cget(a, 128) in
  let _im = (has_import_line(a, src, n, modp, modl) == 0 &&
             (nadd == 0 || iterate(mod_exists_step, nadd, 0, a, modp, modl) == 0) &&
             nadd < max_af_mods()) ? (
    let mp = a + a_af_mods() + nadd * 16 in
    bslice_put_u64_le(mp, 0, modp) + bslice_put_u64_le(mp, 8, modl) + gsd18_cset(a, 128, nadd + 1)
  ) : 0 in
  let _w0 = gsd18_write_all(1, lb, dry_run != 0 ? lit_af_plan(lb) : lit_af_appl(lb)) + gsd18_write_all(1, ed + 40, fc) in
  let _w1 = gsd18_write_all(1, lb, lit_csha(lb)) + gsd18_write_all(1, sha, 16) in
  let _w2 = gsd18_write_all(1, lb, lit_sp_imp_eq(lb)) + gsd18_write_all(1, modp, modl) in
  let _w3 = gsd18_write_all(1, lb, lit_reuse(lb)) + gsd18_write_all(1, hfn_p, hfn_l) in
  let _w4 = gsd18_write_all(1, lb, lit_file_eq(lb)) + gsd18_write_cstr(1, path) + gsd18_write_all(1, lb, lit_nl(lb)) in
  gsd18_cset(a, 120, ned + 1) + ((_ac + _s0 + _s1 + _s2 + _bc + _sh + _e0 + _e1 + _fl + _im + _w0 + _w1 + _w2 + _w3 + _w4) & 0);

/// Scan source statements to collect autofix edits.
effect(write, mmap) fn af_scan_step(st:int, i:int, a:int, src:int, n:int, path:int, dry_run:int, sconst:int) -> int =
  st >= n ? st :
  let c = buf_byte(src, st) in
  (c == 47 && st + 1 < n && buf_byte(src, st + 1) == 47) ? (
    let nl = gsd18_find_byte(src + st, n - st, 10) in
    nl >= 0 ? (st + nl) : n
  ) :
  (c == 32 || c == 9 || c == 13 || c == 10) ? (st + 1) :
  (st + 3 <= n && buf_byte(src, st) == 102 && buf_byte(src, st + 1) == 110 && buf_byte(src, st + 2) == 32 &&
   (st == 0 || buf_byte(src, st - 1) == 10 || buf_byte(src, st - 1) == 13 || buf_byte(src, st - 1) == 59)) ? (
    let sr = iterate(find_stmt_semi_step, n - st, st, src, n) in
    ((sr >> 48) & 1) == 0 ? n :
    let se = sr & 16777215 in
    let _h = af_handle_fn(a, src, n, st, se, path, dry_run, sconst) in
    (se + 1) + (_h & 0)
  ) : (
    let nl = gsd18_find_byte(src + st, n - st, 10) in
    nl >= 0 ? (st + nl + 1) : n
  );

/// Emit missing import lines during autofix output generation.
effect(mmap) fn af_imp_write_step(st:int, i:int, a:int, out:int, lb:int) -> int =
  let mp = a + a_af_mods() + i * 16 in
  let modp = bslice_get_u64_le(mp, 0) in let modl = bslice_get_u64_le(mp, 8) in
  let _0 = memcpy_b(out + st, lb, lit_import_pfx(lb)) in
  let _1 = memcpy_b(out + st + 7, modp, modl) in
  let _2 = buf_set_byte(out, st + 7 + modl, 59) + buf_set_byte(out, st + 8 + modl, 10) in
  st + 9 + modl + ((_0 + _1 + _2) & 0);

/// Apply planned autofix edits into the output buffer.
effect(mmap) fn af_apply_step(st:int, i:int, a:int, src:int, out:int) -> int =
  let cur = (st >> 32) & 16777215 in
  let ow = st & 16777215 in
  let ed = a + a_af_edits() + i * 2240 in
  let es = bslice_get_u64_le(ed, 0) in let ee = bslice_get_u64_le(ed, 8) in let fl = bslice_get_u64_le(ed, 32) in
  let ch = es - cur in
  let _c0 = memcpy_b(out + ow, src + cur, ch) in
  let _c1 = fl > 0 ? memcpy_b(out + ow + ch, ed + 168, fl) : 0 in
  (ee << 32) | ((ow + ch + fl) + ((_c0 + _c1) & 0));

/// Run autofix planning and optional write-back on a single file.
effect(openat, read, write, fsync, close, rename, unlinkat, mmap) fn autofix_file(a:int, path:int, dry_run:int, sconst:int) -> int =
  let src = a + a_src_buf() in
  let n = read_entire_file(path, src, max_src()) in
  n < 0 ? (0 - 1) :
  let _z = gsd18_cset(a, 120, 0) + gsd18_cset(a, 128, 0) in
  let _sc = iterate(af_scan_step, 16384, 0, a + (_z & 0), src, n, path, dry_run, sconst) in
  let ned = cget(a + (_sc & 0), 120) in let nadd = cget(a + (_sc & 0), 128) in
  ned == 0 ? ((_z + _sc) & 0) :
  let _f = cadd(a, 96, ned) + cadd(a, 104, nadd) in
  dry_run != 0 ? ((_z + _sc + _f) & 0) :
  let out = a + a_af_out() in
  let lb = a + a_scratch() + 9700 in
  let ow0 = nadd > 0 ? iterate(af_imp_write_step, nadd, 0, a, out, lb) : 0 in
  let ar = iterate(af_apply_step, ned, ow0, a, src, out) in
  let cur = (ar >> 32) & 16777215 in
  let ow1 = ar & 16777215 in
  let rem = n - cur in
  let _cr = rem > 0 ? memcpy_b(out + ow1, src + cur, rem) : 0 in
  write_file_atomic_af(a, path, out, ow1 + rem) + ((_z + _sc + _f + _cr) & 0);

// ---- CLI arg parsing & main ----
/// Accumulate one decimal digit while parsing an unsigned integer flag.
effect(mmap) fn gsd18_parse_u64_step(st:int, i:int, p:int) -> int =
  (st >> 60) != 0 ? st :
  let c = buf_byte(p, i) in
  c == 0 ? st :
  w27_sdd_is_digit(c) == 0 ? (1 << 60) :
  (st * 10 + (c - 48));

/// Parse a NUL-terminated unsigned integer CLI argument.
effect(mmap) fn parse_u64_arg(p:int) -> int =
  let n = w27_sdd_cstrlen(p) in
  n == 0 ? (0 - 1) :
  let r = iterate(gsd18_parse_u64_step, n, 0, p) in
  ((r >> 60) & 1) != 0 ? (0 - 1) : r;

/// Parse one CLI argument token into runtime configuration.
effect(mmap) fn gsd18_parse_args_step(st:int, i:int, a:int, argc:int, lb:int) -> int =
  let idx = (st >> 32) & 4294967295 in
  let fl = st & 4294967295 in
  (cget(a, 176) != 0 || idx >= argc) ? st :
  let p = cli_argv_ptr(idx) in
  eq_strict(p) != 0 ? (((idx + 1) << 32) | (fl | 1)) :
  eq_json(p) != 0 ? (((idx + 1) << 32) | (fl | 2)) :
  eq_emit_index(p) != 0 ? (((idx + 1) << 32) | (fl | 4)) :
  eq_autofix(p) != 0 ? (((idx + 1) << 32) | (fl | 8)) :
  eq_dry_run(p) != 0 ? (((idx + 1) << 32) | (fl | 16)) :
  eq_alpha_dups(p) != 0 ? (((idx + 1) << 32) | (fl | 32)) :
  eq_skip_const(p) != 0 ? (((idx + 1) << 32) | (fl | 64)) :
  eq_skip_trivial(p) != 0 ? (((idx + 1) << 32) | (fl | 128)) :
  eq_quiet(p) != 0 ? (((idx + 1) << 32) | (fl | 256)) :
  eq_max_dups(p) != 0 ? (
    idx + 1 >= argc ? (let _e = gsd18_cset(a, 176, 2) in st + (_e & 0)) :
    let v = parse_u64_arg(cli_argv_ptr(idx + 1)) in
    v < 0 ? (let _e = gsd18_cset(a, 176, 2) in st + (_e & 0)) :
    (let _v = gsd18_cset(a, 152, v) in (((idx + 2) << 32) | (fl | 512)) + (_v & 0))
  ) :
  eq_index(p) != 0 ? (
    idx + 1 >= argc ? (let _e = gsd18_cset(a, 176, 3) in st + (_e & 0)) :
    (let _ip = gsd18_cset(a, 144, cli_argv_ptr(idx + 1)) in (((idx + 2) << 32) | fl) + (_ip & 0))
  ) :
  (eq_h(p) != 0 || eq_help(p) != 0) ? (let _e = gsd18_cset(a, 176, 1) in st + (_e & 0)) :
  buf_byte(p, 0) == 45 ? (let _e = gsd18_cset(a, 176, 4) + gsd18_cset(a, 184, p) in st + (_e & 0)) :
  (let nf = cget(a, 168) in
   let _af = nf < max_files() ? (bslice_put_u64_le(a + a_files(), nf * 8, p) + gsd18_cset(a, 168, nf + 1)) : 0 in
   (((idx + 1) << 32) | fl) + (_af & 0));

/// Iterate over target files in --emit-index mode.
effect(openat, read, write, close, mmap) fn emit_files_step(st:int, i:int, a:int) -> int =
  st != 0 ? st :
  emit_index_file(a, bslice_get_u64_le(a + a_files(), i * 8)) != 0 ? (i + 1) : 0;

/// Iterate over target files in --autofix mode.
effect(openat, read, write, fsync, close, rename, unlinkat, mmap) fn af_files_step(st:int, i:int, a:int, dry:int, sconst:int) -> int =
  st != 0 ? st :
  autofix_file(a, bslice_get_u64_le(a + a_files(), i * 8), dry, sconst) != 0 ? (i + 1) : 0;

/// Iterate over target files in standard dedup check mode.
effect(openat, read, write, close, mmap) fn proc_files_step(st:int, i:int, a:int, json_mode:int) -> int =
  st != 0 ? st :
  process_file(a, bslice_get_u64_le(a + a_files(), i * 8), json_mode) != 0 ? (i + 1) : 0;

/// Run gs-std-dedup CLI dispatch across the selected mode.
effect(openat, read, write, fsync, close, rename, unlinkat, mmap) fn gsd18_run_main(a:int) -> int =
  let lb = a + a_scratch() + 9800 in
  let _di = lit_default_index(lb) in
  let _z0 = gsd18_cset(a + (_di & 0), 144, lb) in
  let _z1 = gsd18_cset(a + (_z0 & 0), 168, 0) in
  let _z2 = gsd18_cset(a + (_z1 & 0), 176, 0) in
  let _z3 = sha_init_k(a + (_z2 & 0)) in
  let a0 = a + (_z3 & 0) in
  let argc = cli_argc() in
  let pr = iterate(gsd18_parse_args_step, 1024, (1 << 32), a0, argc, lb) in
  let flags = pr & 4294967295 in
  let ap = a + (pr & 0) in
  let err = cget(ap, 176) in
  let mb = ap + a_scratch() + 10000 in
  err == 1 ? (gsd18_write_all(1, mb, lit_usage(mb)) & 0) :
  err == 2 ? (let _w = gsd18_write_all(2, mb, lit_err_bad_max_dups(mb)) in 2 + (_w & 0)) :
  err == 3 ? (let _w = gsd18_write_all(2, mb, lit_err_missing_index_arg(mb)) in 2 + (_w & 0)) :
  err == 4 ? (let _w0 = gsd18_write_all(2, mb, lit_err_unknown_flag(mb)) in let _w1 = gsd18_write_cstr(2, cget(ap, 184) + (_w0 & 0)) in let _w2 = gsd18_write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in 2 + (_w2 & 0)) :
  let nfiles = cget(ap, 168) in
  nfiles == 0 ? (let _w = gsd18_write_all(2, mb, lit_err_missing_target(mb)) in 2 + (_w & 0)) :
  ((flags >> 5) & 1) != 0 ? run_alpha_mode(ap, nfiles, flags) :
  ((flags >> 2) & 1) != 0 ? (
    let _h = gsd18_write_all(1, mb, lit_emit_hdr(mb)) in
    let bad = iterate(emit_files_step, nfiles, 0, ap + (_h & 0)) in
    bad == 0 ? 0 :
    (let _w0 = gsd18_write_all(2, mb, lit_err_missing_target_eq(mb)) in let _w1 = gsd18_write_cstr(2, bslice_get_u64_le(ap + a_files(), (bad - 1) * 8) + (_w0 & 0)) in let _w2 = gsd18_write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in 2 + (_w2 & 0))
  ) :
  let idx_p = cget(ap, 144) in
  ((flags >> 3) & 1) != 0 ? (
    load_index(ap, idx_p) != 0 ? (
      let _w0 = gsd18_write_all(2, mb, lit_err_af_missing_index(mb)) in let _w1 = gsd18_write_cstr(2, idx_p + (_w0 & 0)) in let _w2 = gsd18_write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in 2 + (_w2 & 0)
    ) :
    let dry = (flags >> 4) & 1 in
    let sconst = (flags >> 6) & 1 in
    let bad = iterate(af_files_step, nfiles, 0, ap, dry, sconst) in
    bad != 0 ? (
      let _w0 = gsd18_write_all(2, mb, lit_err_af_target(mb)) in let _w1 = gsd18_write_cstr(2, bslice_get_u64_le(ap + a_files(), (bad - 1) * 8) + (_w0 & 0)) in let _w2 = gsd18_write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in 2 + (_w2 & 0)
    ) :
    let _w0a = gsd18_write_all(1, mb, lit_af_pass(mb)) in
    let _w0b = gsd18_write_u64(1, ap + (_w0a & 0), nfiles) in
    let _w1a = gsd18_write_all(1, mb + (_w0b & 0), lit_sp_checked(mb + (_w0b & 0))) in
    let _w1b = gsd18_write_u64(1, ap + (_w1a & 0), cget(ap, 88)) in
    let _w2a = gsd18_write_all(1, mb + (_w1b & 0), lit_sp_fixed(mb + (_w1b & 0))) in
    let _w2b = gsd18_write_u64(1, ap + (_w2a & 0), cget(ap, 96)) in
    let _w3a = gsd18_write_all(1, mb + (_w2b & 0), lit_sp_imp(mb + (_w2b & 0))) in
    let _w3b = gsd18_write_u64(1, ap + (_w3a & 0), cget(ap, 104)) in
    let _w4a = gsd18_write_all(1, mb + (_w3b & 0), lit_sp_dry(mb + (_w3b & 0))) in
    let _w4b = gsd18_write_u64(1, ap + (_w4a & 0), dry) in
    let _w5 = sconst != 0 ? (let _w5a = gsd18_write_all(1, mb + (_w4b & 0), lit_sp_cskip(mb + (_w4b & 0))) in gsd18_write_u64(1, ap + (_w5a & 0), cget(ap, 112))) : _w4b in
    let _w6 = gsd18_write_all(1, mb + (_w5 & 0), lit_sp_zlib(mb + (_w5 & 0))) in
    _w6 & 0
  ) :
  load_index(ap, idx_p) != 0 ? (
    let _w0 = gsd18_write_all(2, mb, lit_err_missing_index_eq(mb)) in let _w1 = gsd18_write_cstr(2, idx_p + (_w0 & 0)) in let _w2 = gsd18_write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in 2 + (_w2 & 0)
  ) :
  let jm = (flags >> 1) & 1 in
  let strict = flags & 1 in
  let _jo = jm != 0 ? gsd18_write_all(1, mb, lit_j_open(mb)) : 0 in
  let bad = iterate(proc_files_step, nfiles, 0, ap + (_jo & 0), jm) in
  bad != 0 ? (
    let _ja = jm != 0 ? gsd18_write_all(1, mb, lit_j_abort(mb)) : 0 in
    let _w0 = gsd18_write_all(2, mb + (_ja & 0), lit_err_missing_target_eq(mb + (_ja & 0))) in
    let _w1 = gsd18_write_cstr(2, bslice_get_u64_le(ap + a_files(), (bad - 1) * 8) + (_w0 & 0)) in
    let _w2 = gsd18_write_all(2, mb + (_w1 & 0), lit_nl(mb + (_w1 & 0))) in
    2 + (_w2 & 0)
  ) :
  let ch = cget(ap, 24) in
  let hi = cget(ap, 32) in
  let ec = cget(ap, 0) in
  let failed = (strict != 0 && hi > 0) ? 1 : 0 in
  jm != 0 ? (
    let _j0a = gsd18_write_all(1, mb, failed != 0 ? lit_j_close_fail(mb) : lit_j_close_pass(mb)) in
    let _j0b = gsd18_write_u64(1, ap + (_j0a & 0), ch) in
    let _j1a = gsd18_write_all(1, mb + (_j0b & 0), lit_j_hcnt(mb + (_j0b & 0))) in
    let _j1b = gsd18_write_u64(1, ap + (_j1a & 0), hi) in
    let _j2a = gsd18_write_all(1, mb + (_j1b & 0), lit_j_ient(mb + (_j1b & 0))) in
    let _j2b = gsd18_write_u64(1, ap + (_j2a & 0), ec) in
    let _j3 = gsd18_write_all(1, mb + (_j2b & 0), lit_j_end(mb + (_j2b & 0))) in
    failed + (_j3 & 0)
  ) :
  let fd = failed != 0 ? 2 : 1 in
  let _p0a = gsd18_write_all(fd, mb, failed != 0 ? lit_fail_dup(mb) : lit_pass_chk(mb)) in
  let _p0b = gsd18_write_u64(fd, ap + (_p0a & 0), ch) in
  let _p1a = gsd18_write_all(fd, mb + (_p0b & 0), lit_sp_hints(mb + (_p0b & 0))) in
  let _p1b = gsd18_write_u64(fd, ap + (_p1a & 0), hi) in
  let _p2a = gsd18_write_all(fd, mb + (_p1b & 0), lit_sp_ient(mb + (_p1b & 0))) in
  let _p2b = gsd18_write_u64(fd, ap + (_p2a & 0), ec) in
  let _p3 = gsd18_write_all(fd, mb + (_p2b & 0), lit_sp_zlib(mb + (_p2b & 0))) in
  failed + (_p3 & 0);

/// CLI entry point for gs-std-dedup.
effect(openat, read, write, fsync, close, rename, unlinkat, mmap, exit_group) fn main(argc_in:int) -> int =
  let a = sys_mmap_rw(16777216) in
  a <= 0 ? sys_exit(2) : sys_exit(gsd18_run_main(a));
