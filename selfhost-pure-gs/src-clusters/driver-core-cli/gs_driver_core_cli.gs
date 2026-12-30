import "std/sha256.gs";
import "std/hash_io.gs";
import "../shared_sha256_pure.gs";
import "std/arena.gs";
import "std/codec_json.gs";
// ---- FIPS 180-4 SHA-256 ----
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs


// ---- string literals ----
/// Writes literal "--verify-stack" (15 bytes) into buffer b.
effect(mmap) fn lit_cmd_verify_stack(b:int) -> int = 15 + ((wr_u64_le(b, 0, 8747795266263199021) + wr_u64_le(b, 8, 118074580955949)) & 0);

/// Writes literal "--doctor" (9 bytes) into buffer b.
effect(mmap) fn lit_cmd_doctor(b:int) -> int = 9 + ((wr_u64_le(b, 0, 8245937413158087981) + wr_u64_le(b, 8, 0)) & 0);

/// Writes literal "--json" (7 bytes) into buffer b.
effect(mmap) fn lit_cmd_json(b:int) -> int = 7 + ((wr_u64_le(b, 0, 121424956763437)) & 0);

/// Writes literal "--sha256" (9 bytes) into buffer b.
effect(mmap) fn lit_cmd_sha256(b:int) -> int = 9 + ((wr_u64_le(b, 0, 3906083645759368493) + wr_u64_le(b, 8, 0)) & 0);

/// Writes literal "--check-elf64" (14 bytes) into buffer b.
effect(mmap) fn lit_cmd_check_elf64(b:int) -> int = 14 + ((wr_u64_le(b, 0, 3272818841408974125) + wr_u64_le(b, 8, 224250981477)) & 0);

/// Writes literal "bootstrap/stages/gs_launcher_p2.elf" (36 bytes) into buffer b.
effect(mmap) fn lit_launcher(b:int) -> int = 36 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 7959375034532980527) + wr_u64_le(b, 24, 3328846629823670371) + wr_u64_le(b, 32, 6712421)) & 0);

/// Writes literal "bootstrap/stages/native-source-inventory-builder-linux.elf" (59 bytes) into buffer b.
effect(mmap) fn lit_s1(b:int) -> int = 59 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7578825225730879347) + wr_u64_le(b, 32, 8751179571793327726) + wr_u64_le(b, 40, 8243105109760107053) + wr_u64_le(b, 48, 7290897292518321197) + wr_u64_le(b, 56, 26220)) & 0);

/// Writes literal "bootstrap/stages/native-source-inventory-resolver-linux.elf" (60 bytes) into buffer b.
effect(mmap) fn lit_s2(b:int) -> int = 60 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7578825225730879347) + wr_u64_le(b, 32, 8751179571793327726) + wr_u64_le(b, 40, 7311150271015776813) + wr_u64_le(b, 48, 3348555440025513330) + wr_u64_le(b, 56, 6712421)) & 0);

/// Writes literal "bootstrap/stages/native-record-projector-linux.elf" (51 bytes) into buffer b.
effect(mmap) fn lit_s3(b:int) -> int = 51 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 8083227348857742706) + wr_u64_le(b, 32, 8245937412990726002) + wr_u64_le(b, 40, 7290897292518321197) + wr_u64_le(b, 48, 26220)) & 0);

/// Writes literal "bootstrap/stages/native-record-emitter-linux.elf" (49 bytes) into buffer b.
effect(mmap) fn lit_s4(b:int) -> int = 49 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7290593814440535410) + wr_u64_le(b, 32, 7795012310119246189) + wr_u64_le(b, 40, 7380385139617263209) + wr_u64_le(b, 48, 0)) & 0);

/// Writes literal "bootstrap/stages/native-record-elf-linker-linux.elf" (52 bytes) into buffer b.
effect(mmap) fn lit_s5(b:int) -> int = 52 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7290593814440535410) + wr_u64_le(b, 32, 7308056219404297836) + wr_u64_le(b, 40, 3348555440025513330) + wr_u64_le(b, 48, 6712421)) & 0);

/// Writes literal "Usage: gs_driver_p3.elf --sha256 <file>\n" (40 bytes) into buffer b.
effect(mmap) fn lit_usage_sha(b:int) -> int = 40 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 2334672638660800607) + wr_u64_le(b, 24, 3906083645759368493) + wr_u64_le(b, 32, 738138905234521120)) & 0);

/// Writes literal "Usage: gs_driver_p3.elf --check-elf64 <file>\n" (45 bytes) into buffer b.
effect(mmap) fn lit_usage_elf(b:int) -> int = 45 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 2334672638660800607) + wr_u64_le(b, 24, 3272818841408974125) + wr_u64_le(b, 32, 7366798499094359141) + wr_u64_le(b, 40, 43996507241)) & 0);

/// Writes literal "Usage: gs_driver_core_cli [--verify-stack|--doctor|--fixed-point] [--..." (330 bytes) into buffer b.
effect(mmap) fn lit_usage_main(b:int) -> int = 330 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 7810191068106810207) + wr_u64_le(b, 24, 8243124629378113641) + wr_u64_le(b, 32, 7161132920528791145) + wr_u64_le(b, 40, 8386669407139363947) + wr_u64_le(b, 48, 8676578501328663151) + wr_u64_le(b, 56, 8389759083182122085) + wr_u64_le(b, 64, 8030879302798745693) + wr_u64_le(b, 72, 2314885530817027438) + wr_u64_le(b, 80, 7598245882448257056) + wr_u64_le(b, 88, 7310027617769514358) + wr_u64_le(b, 96, 7218475394975687519) + wr_u64_le(b, 104, 7597692896546747493) + wr_u64_le(b, 112, 3342641187694601580) + wr_u64_le(b, 120, 8391735784704471911) + wr_u64_le(b, 128, 7375524267127760174) + wr_u64_le(b, 136, 2314861604952826220) + wr_u64_le(b, 144, 6877954443600470048) + wr_u64_le(b, 152, 7160567712646263396) + wr_u64_le(b, 160, 2335517055826358895) + wr_u64_le(b, 168, 8391178552680262957) + wr_u64_le(b, 176, 7022364554200899954) + wr_u64_le(b, 184, 6733560272691357031) + wr_u64_le(b, 192, 2314885530818453514) + wr_u64_le(b, 200, 7311146985113744231) + wr_u64_le(b, 208, 7160553474711838578) + wr_u64_le(b, 216, 8316297128202758508) + wr_u64_le(b, 224, 4332589768105012596) + wr_u64_le(b, 232, 738154275932435059) + wr_u64_le(b, 240, 7430974707511336992) + wr_u64_le(b, 248, 8243124888234385267) + wr_u64_le(b, 256, 7810191068106810207) + wr_u64_le(b, 264, 3630297618525790313) + wr_u64_le(b, 272, 7308332183131797045) + wr_u64_le(b, 280, 2314885530818447934) + wr_u64_le(b, 288, 8532476744453809952) + wr_u64_le(b, 296, 6874026228985066085) + wr_u64_le(b, 304, 7521905474479418467) + wr_u64_le(b, 312, 3919939707482104677) + wr_u64_le(b, 320, 4496119002941890612) + wr_u64_le(b, 328, 10)) & 0);

/// Writes literal "GS_DRIVER_P3_STACK=PASS launcher=" (33 bytes) into buffer b.
effect(mmap) fn lit_vs_pass(b:int) -> int = 33 + ((wr_u64_le(b, 0, 4996261454297387847) + wr_u64_le(b, 8, 4707479178856914770) + wr_u64_le(b, 16, 2329296972264852291) + wr_u64_le(b, 24, 8243109469235798380) + wr_u64_le(b, 32, 61)) & 0);

/// Writes literal "GS_DRIVER_P3_STACK=FAIL launcher=" (33 bytes) into buffer b.
effect(mmap) fn lit_vs_fail(b:int) -> int = 33 + ((wr_u64_le(b, 0, 4996261454297387847) + wr_u64_le(b, 8, 4707479178856914770) + wr_u64_le(b, 16, 2327315652143827779) + wr_u64_le(b, 24, 8243109469235798380) + wr_u64_le(b, 32, 61)) & 0);

/// Writes literal "B s1_s5_total=" (14 bytes) into buffer b.
effect(mmap) fn lit_vs_mid(b:int) -> int = 14 + ((wr_u64_le(b, 0, 6860516460057534530) + wr_u64_le(b, 8, 67535700782964)) & 0);

/// Writes literal "B tc=" (5 bytes) into buffer b.
effect(mmap) fn lit_vs_tc(b:int) -> int = 5 + ((wr_u64_le(b, 0, 263661559874)) & 0);

/// Writes literal "{\"mode\":\"verify-stack\",\"status\":\"" (33 bytes) into buffer b.
effect(mmap) fn lit_vs_j_pre(b:int) -> int = 33 + ((wr_u64_le(b, 0, 4189022085448540795) + wr_u64_le(b, 8, 3276762806965597730) + wr_u64_le(b, 16, 2462380940888994931) + wr_u64_le(b, 24, 4189037551708894323) + wr_u64_le(b, 32, 34)) & 0);

/// Writes literal "PASS" (4 bytes) into buffer b.
effect(mmap) fn lit_pass(b:int) -> int = 4 + ((wr_u64_le(b, 0, 1397965136)) & 0);

/// Writes literal "FAIL" (4 bytes) into buffer b.
effect(mmap) fn lit_fail(b:int) -> int = 4 + ((wr_u64_le(b, 0, 1279869254)) & 0);

/// Writes literal "\",\"launcher_bytes\":" (19 bytes) into buffer b.
effect(mmap) fn lit_vs_j_lb(b:int) -> int = 19 + ((wr_u64_le(b, 0, 7164793118479494178) + wr_u64_le(b, 8, 7310601558544246120) + wr_u64_le(b, 16, 3809907)) & 0);

/// Writes literal ",\"launcher_zero_libc\":" (22 bytes) into buffer b.
effect(mmap) fn lit_vs_j_lz(b:int) -> int = 22 + ((wr_u64_le(b, 0, 7521977253063565868) + wr_u64_le(b, 8, 6876840936188375653) + wr_u64_le(b, 16, 63919370692972)) & 0);

/// Writes literal ",\"stages_present\":" (18 bytes) into buffer b.
effect(mmap) fn lit_vs_j_sp(b:int) -> int = 18 + ((wr_u64_le(b, 0, 8315165955272679980) + wr_u64_le(b, 8, 8389754702135455839) + wr_u64_le(b, 16, 14882)) & 0);

/// Writes literal ",\"stages_zero_libc\":" (20 bytes) into buffer b.
effect(mmap) fn lit_vs_j_sz(b:int) -> int = 20 + ((wr_u64_le(b, 0, 8315165955272679980) + wr_u64_le(b, 8, 7596551603732445791) + wr_u64_le(b, 16, 975332194)) & 0);

/// Writes literal ",\"s1_s5_bytes\":" (15 bytes) into buffer b.
effect(mmap) fn lit_vs_j_sb(b:int) -> int = 15 + ((wr_u64_le(b, 0, 6860516460057535020) + wr_u64_le(b, 8, 16363427667933538)) & 0);

/// Writes literal ",\"tc_fp\":\"" (10 bytes) into buffer b.
effect(mmap) fn lit_vs_j_tc(b:int) -> int = 10 + ((wr_u64_le(b, 0, 2481595954557624876) + wr_u64_le(b, 8, 8762)) & 0);

/// Writes literal "ELF64_ZERO_LIBC=PASS bytes=" (27 bytes) into buffer b.
effect(mmap) fn lit_elf_pass(b:int) -> int = 27 + ((wr_u64_le(b, 0, 4997411414374501445) + wr_u64_le(b, 8, 4414444942334578514) + wr_u64_le(b, 16, 8392847271558070608) + wr_u64_le(b, 24, 4027237)) & 0);

/// Writes literal "ELF64_ZERO_LIBC=FAIL bytes=" (27 bytes) into buffer b.
effect(mmap) fn lit_elf_fail(b:int) -> int = 27 + ((wr_u64_le(b, 0, 4997411414374501445) + wr_u64_le(b, 8, 4414444942334578514) + wr_u64_le(b, 16, 8392847271439974726) + wr_u64_le(b, 24, 4027237)) & 0);

/// Writes literal " sha256=" (8 bytes) into buffer b.
effect(mmap) fn lit_elf_sha(b:int) -> int = 8 + ((wr_u64_le(b, 0, 4410771375554851616)) & 0);

/// Writes literal "ERR[" (4 bytes) into buffer b.
effect(mmap) fn lit_err_pre(b:int) -> int = 4 + ((wr_u64_le(b, 0, 1532121669)) & 0);

/// Writes literal "]: " (3 bytes) into buffer b.
effect(mmap) fn lit_err_mid(b:int) -> int = 3 + ((wr_u64_le(b, 0, 2112093)) & 0);

/// Writes literal ": " (2 bytes) into buffer b.
effect(mmap) fn lit_err_sep(b:int) -> int = 2 + ((wr_u64_le(b, 0, 8250)) & 0);

/// Writes literal " (code=" (7 bytes) into buffer b.
effect(mmap) fn lit_err_code(b:int) -> int = 7 + ((wr_u64_le(b, 0, 17281455619254304)) & 0);

/// Writes literal ")\n" (2 bytes) into buffer b.
effect(mmap) fn lit_err_suf(b:int) -> int = 2 + ((wr_u64_le(b, 0, 2601)) & 0);

/// Writes literal "sha256" (6 bytes) into buffer b.
effect(mmap) fn lit_op_sha(b:int) -> int = 6 + ((wr_u64_le(b, 0, 59602106411123)) & 0);

/// Writes literal "check-elf64" (11 bytes) into buffer b.
effect(mmap) fn lit_op_elf(b:int) -> int = 11 + ((wr_u64_le(b, 0, 7810699067996334179) + wr_u64_le(b, 8, 3421798)) & 0);

/// Writes literal "verify-stack" (12 bytes) into buffer b.
effect(mmap) fn lit_op_vs(b:int) -> int = 12 + ((wr_u64_le(b, 0, 8299423169076422006) + wr_u64_le(b, 8, 1801675124)) & 0);

/// Writes literal "EPERM" (5 bytes) into buffer b.
effect(mmap) fn lit_e_eperm(b:int) -> int = 5 + ((wr_u64_le(b, 0, 332092756037)) & 0);

/// Writes literal "ENOENT" (6 bytes) into buffer b.
effect(mmap) fn lit_e_enoent(b:int) -> int = 6 + ((wr_u64_le(b, 0, 92695147007557)) & 0);

/// Writes literal "EIO" (3 bytes) into buffer b.
effect(mmap) fn lit_e_eio(b:int) -> int = 3 + ((wr_u64_le(b, 0, 5196101)) & 0);

/// Writes literal "EACCES" (6 bytes) into buffer b.
effect(mmap) fn lit_e_eacces(b:int) -> int = 6 + ((wr_u64_le(b, 0, 91556946329925)) & 0);

/// Writes literal "EEXIST" (6 bytes) into buffer b.
effect(mmap) fn lit_e_eexist(b:int) -> int = 6 + ((wr_u64_le(b, 0, 92716689540421)) & 0);

/// Writes literal "ENOTDIR" (7 bytes) into buffer b.
effect(mmap) fn lit_e_enotdir(b:int) -> int = 7 + ((wr_u64_le(b, 0, 23161505911361093)) & 0);

/// Writes literal "EISDIR" (6 bytes) into buffer b.
effect(mmap) fn lit_e_eisdir(b:int) -> int = 6 + ((wr_u64_le(b, 0, 90474632399173)) & 0);

/// Writes literal "EINVAL" (6 bytes) into buffer b.
effect(mmap) fn lit_e_einval(b:int) -> int = 6 + ((wr_u64_le(b, 0, 83843504556357)) & 0);

/// Writes literal "EFBIG" (5 bytes) into buffer b.
effect(mmap) fn lit_e_efbig(b:int) -> int = 5 + ((wr_u64_le(b, 0, 306171758149)) & 0);

/// Writes literal "ELOOP" (5 bytes) into buffer b.
effect(mmap) fn lit_e_eloop(b:int) -> int = 5 + ((wr_u64_le(b, 0, 344927980613)) & 0);

/// Writes literal "SIZE_LIMIT" (10 bytes) into buffer b.
effect(mmap) fn lit_e_sz(b:int) -> int = 10 + ((wr_u64_le(b, 0, 5569066386289477971) + wr_u64_le(b, 8, 21577)) & 0);

/// Writes literal "SHORT_READ" (10 bytes) into buffer b.
effect(mmap) fn lit_e_sr(b:int) -> int = 10 + ((wr_u64_le(b, 0, 4995159752470120531) + wr_u64_le(b, 8, 17473)) & 0);

/// Writes literal "IO_ERROR" (8 bytes) into buffer b.
effect(mmap) fn lit_e_io(b:int) -> int = 8 + ((wr_u64_le(b, 0, 5931049747574902601)) & 0);

// ---- arena layout (m = 8 MiB) ----
/// Returns arena offset for o_s256 (m + arena offset).
effect(mmap) fn o_s256(m:int) -> int = m;
/// Returns arena offset for temporary scratch buffer.
effect(mmap) fn gdcc18_o_tmp(m:int) -> int = m + 4096;
/// Returns arena offset for output path/buffer.
effect(mmap) fn gdcc18_o_out(m:int) -> int = m + 8192;
/// Returns arena offset for stat(2) struct buffer.
effect(mmap) fn gdcc18_o_stat(m:int) -> int = m + 24576;
/// Returns arena offset for o_tc (m + 25600).
effect(mmap) fn o_tc(m:int) -> int = m + 25600;
/// Returns arena offset for o_tc_hex (m + 26624).
effect(mmap) fn o_tc_hex(m:int) -> int = m + 26624;
/// Returns arena offset for o_path (m + 27648).
effect(mmap) fn o_path(m:int) -> int = m + 27648;
/// Returns arena offset for file I/O buffer.
effect(mmap) fn gdcc18_o_fbuf(m:int) -> int = m + 65536;
/// Returns file I/O buffer capacity in bytes (4 MiB).
fn gdcc18_fbuf_cap() -> int = 4194304;

// ---- basic buffer & cstr helpers ----

/// Iterate step computing NUL-terminated C-string length.
effect(mmap) fn gdcc18_cstr_len_step(len:int, i:int, p:int) -> int = len < i ? len : (buf_byte(p, i) == 0 ? i : i + 1);
/// Returns byte length of NUL-terminated C-string at ptr.
effect(mmap) fn cstr_len(p:int) -> int = iterate(gdcc18_cstr_len_step, 4096, 0, p);

/// Iterate step comparing two NUL-terminated C-strings byte by byte.
effect(mmap) fn gdcc18_cstr_eq_step(ok:int, i:int, a:int, b:int) -> int =
  ok != 1 ? ok :
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? 0 : (ca == 0 ? 2 : 1);
/// Returns 1 if NUL-terminated C-strings at a and b are equal, else 0.
effect(mmap) fn gdcc18_cstr_eq(a:int, b:int) -> int = iterate(gdcc18_cstr_eq_step, 512, 1, a, b) == 2 ? 1 : 0;

/// Iterate step copying bytes from src to dst.
effect(mmap) fn gdcc18_mem_copy_step(acc:int, i:int, dst:int, src:int) -> int = acc + (buf_set_byte(dst, i, buf_byte(src, i)) & 0);
/// Copies n bytes from src into dst and returns n.
effect(mmap) fn gdcc_mc_u64_step(acc:int, i:int, dst:int, src:int) -> int =
  acc + (buf_set_u64(dst, i * 8, buf_u64(src, i * 8)) & 0);
/// Copy n bytes using 8-byte u64 chunks with 0..7 byte tail.
effect(mmap) fn gdcc18_mem_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let q = n >> 3 in
  let rem = n & 7 in
  let _w = q > 0 ? iterate(gdcc_mc_u64_step, q, 0, dst, src) : 0 in
  let _t = rem > 0 ? iterate(gdcc18_mem_copy_step, rem, 0, dst + q * 8, src + q * 8) : 0 in
  (_w + _t) & 0;

/// Appends len raw bytes from ptr into buffer b at pos.
effect(mmap) fn gdcc18_sbuf_raw(b:int, pos:int, src:int, n:int) -> int =
  let _c = gdcc18_mem_copy(b + pos, src, n) in
  pos + n + (_c & 0);

/// Appends NUL-terminated C-string at ptr into buffer b at pos.
effect(mmap) fn gdcc18_sbuf_cstr(b:int, pos:int, src:int) -> int = gdcc18_sbuf_raw(b, pos, src, cstr_len(src));

/// Appends a single byte v into buffer b at pos.
effect(mmap) fn gdcc18_sbuf_byte(b:int, pos:int, ch:int) -> int =
  let _w = buf_set_byte(b, pos, ch) in
  pos + 1 + (_w & 0);

/// Iterate step formatting unsigned integer digits in reverse order.
effect(mmap) fn gdcc18_fmt_u64_rev_step(st:int, _i:int, tmp:int) -> int =
  let n = st & 63 in
  let v = st >> 6 in
  (v == 0 && n > 0) ? st :
  let d = v % 10 in
  let _w = buf_set_byte(tmp, n, 48 + d) in
  ((v / 10) << 6) | ((n + 1) + (_w & 0));

/// Iterate step reversing formatted decimal digits into destination buffer.
effect(mmap) fn gdcc18_fmt_u64_copy_step(acc:int, i:int, dst:int, pos:int, tmp:int, n:int) -> int =
  acc + (buf_set_byte(dst, pos + i, buf_byte(tmp, n - 1 - i)) & 0);

/// Formats unsigned integer v as decimal into buffer b at pos.
effect(mmap) fn gdcc18_sbuf_u64(dst:int, pos:int, v:int, tmp:int) -> int =
  let st = iterate(gdcc18_fmt_u64_rev_step, 24, v << 6, tmp) in
  let n = st & 63 in
  let _c = iterate(gdcc18_fmt_u64_copy_step, n, 0, dst, pos, tmp, n) in
  pos + n + (_c & 0);

/// Formats signed 64-bit integer v as decimal into buffer b at pos.
effect(mmap) fn sbuf_i64(dst:int, pos:int, v:int, tmp:int) -> int =
  v < 0 ? gdcc18_sbuf_u64(dst, gdcc18_sbuf_byte(dst, pos, 45), 0 - v, tmp) :
  gdcc18_sbuf_u64(dst, pos, v, tmp);

/// Writes len bytes from buf to file descriptor fd.
effect(write) fn gdcc18_write_all(fd:int, buf:int, n:int) -> int = n <= 0 ? 0 : sys_write(fd, buf, n);
/// Bundle 4 MiB output buffer base (aligned, non-overlapping past 7,021,056).
fn gdcc_o_bbuf(m:int) -> int = m + 8388608;
/// Bundle 4 MiB output buffer cursor slot.
fn gdcc_o_bpos(m:int) -> int = m + 12582912;
/// Bundle 4 MiB output buffer capacity.
fn gdcc_bbuf_cap() -> int = 4194304;
/// Map arena follows the bundle cursor; all records remain private to this compile.
fn sm_meta(m:int) -> int = gdcc_o_bpos(m)+8;
/// Map records are 16 bytes: merged start+length, module+line+source-column.
fn sm_rows(m:int) -> int = sm_meta(m)+56;
/// Reset map generation while preserving root module identity and initial module count.
effect(mmap) fn sm_reset(m:int) -> int =
  let t=sm_meta(m) in
  (wr_u64_le(t,0,0)+wr_u64_le(t,8,0)+wr_u64_le(t,24,0))&0;
/// Mark the entire map unusable rather than returning partial coordinates.
effect(mmap) fn sm_invalid(m:int) -> int = wr_u64_le(sm_meta(m),8,-1)&0;
/// Account for the exact number of bytes emitted; synthetic spans have line zero.
effect(mmap) fn sm_append(m:int,n:int,line:int,col:int) -> int =
  n<=0 ? 0 :
  let t=sm_meta(m),off=rd_u64_le(t,0),rows=rd_u64_le(t,8) in
  let w=wr_u64_le(t,0,off+n) in
  rows<0||line<=0 ? 0+(w&0) :
  rows>=250000||off+n>=4294967296||line>=65536||col<1||col>=16777216 ?
    sm_invalid(m+(w&0)) :
  let ri=sm_rows(m)+16*rows in
  let origin=rd_u64_le(t,16)+(line<<8)+(col<<24) in
  (wr_u64_le(ri,0,off+(n<<32))+wr_u64_le(ri,8,origin)+wr_u64_le(t,8,rows+1)+w)&0;
/// Find a matching half-open segment; bytes emitted only synthetically have no match.
effect(mmap) fn sm_lookup_step(hit:int,i:int,m:int,pos:int) -> int =
  hit!=0 ? hit :
  let r=sm_rows(m)+16*i,w=rd_u64_le(r,0) in
  let begin=w&4294967295,len=w>>32 in
  pos>=begin&&pos<begin+len ? r : 0;
/// Translate only a validated offset belonging to this exact map generation.
effect(mmap) fn sm_lookup(m:int) -> int =
  let t=sm_meta(m),pos=rd_u64_le(t,24)-1,rows=rd_u64_le(t,8) in
  pos<0||rows<=0||pos>=rd_u64_le(t,0) ? 0 :
  iterate(sm_lookup_step,rows,0,m,pos);
/// Parse one lowercase hexadecimal digit from a bounded child diagnostic field.
effect(mmap) fn sm_hex_step(acc:int,i:int,p:int) -> int =
  acc<0 ? acc :
  let c=buf_byte(p,i),d=c>=48&&c<=57?c-48:c>=97&&c<=102?c-87:-1 in
  d<0 ? -1 : acc*16+d;
/// Locate the stage-matched launcher offset tag exactly at a line boundary.
effect(mmap) fn sm_diag_step(acc:int,i:int,b:int,n:int,stage:int) -> int =
  acc!=0 ? acc : i+36>n||(i>0&&buf_byte(b,i-1)!=10) ? 0 :
  rd_u64_le(b,i)!=(stage==1?5279449328641856327:5279449332936823623)||rd_u64_le(b,i+8)!=7810489104209823553||
  rd_u64_le(b,i+16)!=7520841453659119461||buf_byte(b,i+24)!=101||buf_byte(b,i+25)!=120||
  buf_byte(b,i+26)!=61||(buf_byte(b,i+35)!=124&&buf_byte(b,i+35)!=10) ? 0 :
  let got=iterate(sm_hex_step,8,0,b+i+27) in got<0 ? 0 : got+1;

/// Flush buffered bundle output fail-closed.
effect(mmap, write) fn gdcc_bbuf_flush(m:int, out_fd:int) -> int =
  let p = rd_u64_le(gdcc_o_bpos(m), 0) in
  p <= 0 ? 0 :
  let w = gdcc18_write_all(out_fd, gdcc_o_bbuf(m), p) in
  let _z = wr_u64_le(gdcc_o_bpos(m), 0, 0) in
  w < p ? -1 : 0;
/// Append n bytes to 4 MiB bundle output buffer, flushing when needed.
effect(mmap, write) fn gdcc_bbuf_put(m:int, out_fd:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let p = rd_u64_le(gdcc_o_bpos(m), 0) in
  let cap = gdcc_bbuf_cap() in
  n >= cap ?
    (let fl = gdcc_bbuf_flush(m, out_fd) in
     fl < 0 ? fl :
     let w = gdcc18_write_all(out_fd, src, n) in
     w < n ? -1 : 0) :
  (p + n > cap ?
    (let fl = gdcc_bbuf_flush(m, out_fd) in
     fl < 0 ? fl :
     let _c = gdcc18_mem_copy(gdcc_o_bbuf(m), src, n) in
     (wr_u64_le(gdcc_o_bpos(m), 0, n) & 0) + (_c & 0)) :
    (let _c = gdcc18_mem_copy(gdcc_o_bbuf(m) + p, src, n) in
     (wr_u64_le(gdcc_o_bpos(m), 0, p + n) & 0) + (_c & 0)));
/// Append a single byte to 4 MiB bundle output buffer.
effect(mmap, write) fn gdcc_bbuf_put1(m:int, out_fd:int, b:int) -> int =
  let p = rd_u64_le(gdcc_o_bpos(m), 0) in
  let fl = p + 1 > gdcc_bbuf_cap() ? gdcc_bbuf_flush(m, out_fd) : 0 in
  fl < 0 ? fl :
  let np = rd_u64_le(gdcc_o_bpos(m), 0) in
  let _s = buf_set_byte(gdcc_o_bbuf(m) + np, 0, b) in
  (wr_u64_le(gdcc_o_bpos(m), 0, np + 1) & 0) + (_s & 0);

// ---- ELF64 zero-libc verifier ----
/// Iterate step scanning ELF64 program headers for PT_INTERP/PT_DYNAMIC.
effect(mmap) fn elf_phdr_step(st:int, i:int, fb:int, phoff:int, phentsz:int) -> int =
  st < 0 ? st :
  let pt = rd_u32_le(fb, phoff + i * phentsz) in
  (pt == 2 || pt == 3) ? -1 :
  pt == 1 ? 1 : st;

/// Verifies ELF64 header and program headers have zero libc/INTERP/DYNAMIC deps.
effect(mmap) fn verify_elf64_zero_libc(fb:int, sz:int) -> int =
  sz < 64 ? 0 :
  (buf_byte(fb, 0) != 127 || buf_byte(fb, 1) != 69 || buf_byte(fb, 2) != 76 || buf_byte(fb, 3) != 70) ? 0 :
  (buf_byte(fb, 4) != 2 || buf_byte(fb, 5) != 1) ? 0 :
  let etype = rd_u16_le(fb, 16) in
  let emach = rd_u16_le(fb, 18) in
  (etype != 2 && etype != 3) ? 0 :
  emach != 62 ? 0 :
  let phoff = rd_u64_le(fb, 32) in
  let phentsz = rd_u16_le(fb, 54) in
  let phnum = rd_u16_le(fb, 56) in
  (phnum == 0 || phentsz < 56) ? 0 :
  (phoff + phnum * phentsz > sz) ? 0 :
  iterate(elf_phdr_step, phnum, 0, fb, phoff, phentsz) == 1 ? 1 : 0;

// ---- I/O & SHA-256 ----
/// Iterate step reading a file descriptor to EOF and hashing chunks.
effect(mmap, openat, read, close, fstat) fn gdcc18_read_loop_step(st:int, _i:int, fd:int, buf:int, target:int) -> int =
  st < 0 ? st :
  st >= target ? st :
  let rem = target - st in
  let chunk = rem > 65536 ? 65536 : rem in
  let got = sys_read(fd, buf + st, chunk) in
  got < 0 ? got : (got == 0 ? st : st + got);

/// Reads file at path into dst buffer (bounded by gdcc18_fbuf_cap) without hashing.
effect(mmap, openat, read, close, fstat) fn read_file_to_buf(m:int, path:int, dst:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? fd :
  let st = gdcc18_o_stat(m) in
  let sr = sys_fstat(fd, st) in
  sr < 0 ? (sr + (sys_close(fd) & 0)) :
  let sz = rd_u64_le(st, 48) in
  sz > gdcc18_fbuf_cap() ? (-2002 + (sys_close(fd) & 0)) :
  let got = sz == 0 ? 0 : iterate(gdcc18_read_loop_step, 1024, 0, fd, dst, sz) in
  let _cl = sys_close(fd) in
  got < 0 ? (got + (_cl & 0)) :
  got != sz ? (-2003 + (_cl & 0)) :
  sz + (_cl & 0);

/// Reads file at path into arena fbuf without hashing.
effect(mmap, openat, read, close, fstat) fn read_file_only(m:int, path:int) -> int =
  read_file_to_buf(m, path, gdcc18_o_fbuf(m));

/// Reads file at path into arena buffer and computes its SHA-256 hex digest.
effect(mmap, openat, read, close, fstat) fn read_file_and_hash(m:int, path:int) -> int =
  let sz = read_file_only(m, path) in
  sz < 0 ? sz :
  let c = o_s256(m) in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c, gdcc18_o_fbuf(m), sz) in
  let _f = s256_final_hex(c) in
  sz + ((_i + _u + _f) & 0);

/// Appends symbolic errno name for negative syscall return code.
effect(mmap) fn emit_errno_name(b:int, pos:int, rc:int) -> int =
  rc == -2002 ? (pos + lit_e_sz(b + pos)) :
  rc == -2003 ? (pos + lit_e_sr(b + pos)) :
  rc == -2 ? (pos + lit_e_enoent(b + pos)) :
  rc == -1 ? (pos + lit_e_eperm(b + pos)) :
  rc == -5 ? (pos + lit_e_eio(b + pos)) :
  rc == -13 ? (pos + lit_e_eacces(b + pos)) :
  rc == -17 ? (pos + lit_e_eexist(b + pos)) :
  rc == -20 ? (pos + lit_e_enotdir(b + pos)) :
  rc == -21 ? (pos + lit_e_eisdir(b + pos)) :
  rc == -22 ? (pos + lit_e_einval(b + pos)) :
  rc == -27 ? (pos + lit_e_efbig(b + pos)) :
  rc == -40 ? (pos + lit_e_eloop(b + pos)) :
  (pos + lit_e_io(b + pos));

/// Emits structured I/O error diagnostic for path and negative errno.
effect(mmap, write) fn report_io_err(m:int, op_kind:int, path:int, rc:int) -> int =
  let b = gdcc18_o_out(m) in
  let tmp = gdcc18_o_tmp(m) in
  let p0 = lit_err_pre(b) in
  let p1 = op_kind == 1 ? (p0 + lit_op_sha(b + p0)) :
           op_kind == 2 ? (p0 + lit_op_elf(b + p0)) :
           (p0 + lit_op_vs(b + p0)) in
  let p2 = p1 + lit_err_mid(b + p1) in
  let p3 = gdcc18_sbuf_cstr(b, p2, path) in
  let p4 = p3 + lit_err_sep(b + p3) in
  let p5 = emit_errno_name(b, p4, rc) in
  let p6 = p5 + lit_err_code(b + p5) in
  let p7 = sbuf_i64(b, p6, rc, tmp) in
  let p8 = p7 + lit_err_suf(b + p7) in
  let _w = gdcc18_write_all(2, b, p8) in
  1 + (_w & 0);

// ---- cmd_sha256 ----
/// CLI subcommand computing and printing SHA-256 hex digest of a file.
effect(mmap, openat, read, write, close, fstat) fn cmd_sha256(m:int, path:int) -> int =
  let sz = read_file_and_hash(m, path) in
  sz < 0 ? report_io_err(m, 1, path, sz) :
  let b = gdcc18_o_out(m) in
  let p0 = gdcc18_sbuf_raw(b, 0, o_s256(m) + 240, 64) in
  let p1 = gdcc18_sbuf_byte(b, p0, 32) in
  let p2 = gdcc18_sbuf_byte(b, p1, 32) in
  let p3 = gdcc18_sbuf_cstr(b, p2, path) in
  let p4 = gdcc18_sbuf_byte(b, p3, 10) in
  let _w = gdcc18_write_all(1, b, p4) in
  0 + (_w & 0);

// ---- cmd_check_elf64 ----
/// CLI subcommand verifying zero-libc ELF64 structure for a binary path.
effect(mmap, openat, read, write, close, fstat) fn cmd_check_elf64(m:int, path:int) -> int =
  let sz = read_file_and_hash(m, path) in
  sz < 0 ? report_io_err(m, 2, path, sz) :
  let ok = verify_elf64_zero_libc(gdcc18_o_fbuf(m), sz) in
  let b = gdcc18_o_out(m) in
  let p0 = ok == 1 ? lit_elf_pass(b) : lit_elf_fail(b) in
  let p1 = gdcc18_sbuf_u64(b, p0, sz, gdcc18_o_tmp(m)) in
  let p2 = p1 + lit_elf_sha(b + p1) in
  let p3 = gdcc18_sbuf_raw(b, p2, o_s256(m) + 240, 16) in
  let p4 = gdcc18_sbuf_byte(b, p3, 10) in
  let _w = gdcc18_write_all(1, b, p4) in
  (ok == 1 ? 0 : 1) + (_w & 0);

// ---- cmd_verify_stack ----
/// Builds full path to bootstrap stage artifact inside stage directory.
effect(mmap) fn load_stage_path(p:int, idx:int) -> int =
  idx == 0 ? lit_s1(p) :
  idx == 1 ? lit_s2(p) :
  idx == 2 ? lit_s3(p) :
  idx == 3 ? lit_s4(p) :
  lit_s5(p);

/// Iterate step verifying SHA-256 and zero-libc integrity of one bootstrap stage.
effect(mmap, openat, read, close, fstat) fn vs_stage_step(st:int, idx:int, m:int) -> int =
  // st packs: stages_present (bits 0..7) | stages_zero_libc (bits 8..15) | tc_pos (bits 16..31) | total_bytes (bits 32..63)
  let pbuf = o_path(m) in
  let _pl = load_stage_path(pbuf, idx) in
  let sz = read_file_and_hash(m, pbuf + (_pl & 0)) in
  sz < 0 ? st :
  let ok = verify_elf64_zero_libc(gdcc18_o_fbuf(m), sz) in
  let sp = st & 255 in
  let szo = (st >> 8) & 255 in
  let tcp = (st >> 16) & 65535 in
  let tot = st >> 32 in
  let _cp = gdcc18_mem_copy(o_tc(m) + tcp, o_s256(m) + 240, 64) in
  ((sp + 1) | ((szo + ok) << 8) | ((tcp + 64) << 16) | ((tot + sz) << 32)) + (_cp & 0);

/// CLI subcommand verifying the full S1-S5 bootstrap stage stack.
effect(mmap, openat, read, write, close, fstat) fn cmd_verify_stack(m:int, json_mode:int) -> int =
  let lpath = o_path(m) in
  let _lp = lit_launcher(lpath) in
  let lsz = read_file_and_hash(m, lpath + (_lp & 0)) in
  lsz < 0 ? report_io_err(m, 3, lpath, lsz) :
  let lnch_ok = verify_elf64_zero_libc(gdcc18_o_fbuf(m), lsz) in
  let _cp0 = gdcc18_mem_copy(o_tc(m), o_s256(m) + 240, 64) in
  let st0 = (64 << 16) + (_cp0 & 0) in
  let st = iterate(vs_stage_step, 5, st0, m) in
  let sp = st & 255 in
  let szo = (st >> 8) & 255 in
  let tcp = (st >> 16) & 65535 in
  let tot = st >> 32 in
  let c = o_s256(m) in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c, o_tc(m), tcp) in
  let _f = s256_final_hex(c) in
  let ok = (lnch_ok == 1 && sp == 5 && szo == 5) ? 1 : 0 in
  let b = gdcc18_o_out(m) in
  let tmp = gdcc18_o_tmp(m) in
  let _dep = (_i + _u + _f) & 0 in
  let len = json_mode == 1 ?
    (let p0 = lit_vs_j_pre(b) in
     let p1 = ok == 1 ? (p0 + lit_pass(b + p0)) : (p0 + lit_fail(b + p0)) in
     let p2 = p1 + lit_vs_j_lb(b + p1) in
     let p3 = gdcc18_sbuf_u64(b, p2, lsz, tmp) in
     let p4 = p3 + lit_vs_j_lz(b + p3) in
     let p5 = gdcc18_sbuf_u64(b, p4, lnch_ok, tmp) in
     let p6 = p5 + lit_vs_j_sp(b + p5) in
     let p7 = gdcc18_sbuf_u64(b, p6, sp, tmp) in
     let p8 = p7 + lit_vs_j_sz(b + p7) in
     let p9 = gdcc18_sbuf_u64(b, p8, szo, tmp) in
     let p10 = p9 + lit_vs_j_sb(b + p9) in
     let p11 = gdcc18_sbuf_u64(b, p10, tot, tmp) in
     let p12 = p11 + lit_vs_j_tc(b + p11) in
     let p13 = gdcc18_sbuf_raw(b, p12, c + 240, 64) in
     let p14 = gdcc18_sbuf_byte(b, p13, 34) in
     let p15 = gdcc18_sbuf_byte(b, p14, 125) in
     gdcc18_sbuf_byte(b, p15, 10)) :
    (let p0 = ok == 1 ? lit_vs_pass(b) : lit_vs_fail(b) in
     let p1 = gdcc18_sbuf_u64(b, p0, lsz, tmp) in
     let p2 = p1 + lit_vs_mid(b + p1) in
     let p3 = gdcc18_sbuf_u64(b, p2, tot, tmp) in
     let p4 = p3 + lit_vs_tc(b + p3) in
     let p5 = gdcc18_sbuf_raw(b, p4, c + 240, 12) in
     gdcc18_sbuf_byte(b, p5, 10)) in
  let _w = gdcc18_write_all(1, b, len + _dep) in
  (ok == 1 ? 0 : 1) + (_w & 0);

/// Writes literal "--det-compile" (14 bytes) into buffer b.
effect(mmap) fn lit_cmd_det_compile(b:int) -> int = 14 + ((wr_u64_le(b, 0, 8026308938844876077) + wr_u64_le(b, 8, 435610546285)) & 0);

/// Writes literal "--bootstrap" (12 bytes) into buffer b.
effect(mmap) fn lit_cmd_bootstrap(b:int) -> int = 12 + ((wr_u64_le(b, 0, 8391178552680262957) + wr_u64_le(b, 8, 7364978)) & 0);

/// Writes literal "Usage: gs_driver_core_cli --det-compile <src.gs> <out.elf> [flags]\n" (68 bytes) into buffer b.
effect(mmap) fn lit_usage_det(b:int) -> int = 68 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 7810191068106810207) + wr_u64_le(b, 24, 3275354309934260329) + wr_u64_le(b, 32, 2334391181975056227) + wr_u64_le(b, 40, 4500053901607859004) + wr_u64_le(b, 48, 7810700206465301536) + wr_u64_le(b, 56, 7449354445518814822) + wr_u64_le(b, 64, 679283)) & 0);

/// Writes literal "bootstrap/stages" (17 bytes) into buffer b.
effect(mmap) fn lit_def_stages(b:int) -> int = 17 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 0)) & 0);

/// Writes literal "GS_SELFHOST_GEN_DIR=" (21 bytes) into buffer b.
effect(mmap) fn lit_env_pfx(b:int) -> int = 21 + ((wr_u64_le(b, 0, 5207933879735767879) + wr_u64_le(b, 8, 6867502654630941519) + wr_u64_le(b, 16, 1028802884)) & 0);

/// Writes literal ".d1" (4 bytes) into buffer b.
effect(mmap) fn lit_suf_d1(b:int) -> int = 4 + ((wr_u64_le(b, 0, 3236910)) & 0);

/// Writes literal ".d2" (4 bytes) into buffer b.
effect(mmap) fn lit_suf_d2(b:int) -> int = 4 + ((wr_u64_le(b, 0, 3302446)) & 0);

/// Writes literal "native-record-instruction-atlas.s32" (36 bytes) into buffer b.
effect(mmap) fn lit_atlas_name(b:int) -> int = 36 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 7955940126166573925) + wr_u64_le(b, 16, 8028075781285639283) + wr_u64_le(b, 24, 3347126066503298414) + wr_u64_le(b, 32, 3289971)) & 0);

/// Writes literal "native-source-inventory-builder-linux.elf" (42 bytes) into buffer b.
effect(mmap) fn lit_b_s1(b:int) -> int = 42 + ((wr_u64_le(b, 0, 8299401247563473262) + wr_u64_le(b, 8, 7955940130210084207) + wr_u64_le(b, 16, 3276776026909074806) + wr_u64_le(b, 24, 3274791361041757538) + wr_u64_le(b, 32, 7810700223645116780) + wr_u64_le(b, 40, 102)) & 0);

/// Writes literal "native-source-inventory-resolver-linux.elf" (43 bytes) into buffer b.
effect(mmap) fn lit_b_s2(b:int) -> int = 43 + ((wr_u64_le(b, 0, 8299401247563473262) + wr_u64_le(b, 8, 7955940130210084207) + wr_u64_le(b, 16, 3276776026909074806) + wr_u64_le(b, 24, 8243124901069940082) + wr_u64_le(b, 32, 7290897292518321197) + wr_u64_le(b, 40, 26220)) & 0);

/// Writes literal "native-record-projector-linux.elf" (34 bytes) into buffer b.
effect(mmap) fn lit_b_s3(b:int) -> int = 34 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 8246140827155260261) + wr_u64_le(b, 16, 3274802424726252143) + wr_u64_le(b, 24, 7810700223645116780) + wr_u64_le(b, 32, 102)) & 0);

/// Writes literal "native-record-emitter-linux.elf" (32 bytes) into buffer b.
effect(mmap) fn lit_b_s4(b:int) -> int = 32 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 7882756632221803365) + wr_u64_le(b, 16, 7596496640818836585) + wr_u64_le(b, 24, 28829629451629934)) & 0);

/// Writes literal "native-record-elf-linker-linux.elf" (35 bytes) into buffer b.
effect(mmap) fn lit_b_s5(b:int) -> int = 35 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 7810699038183875429) + wr_u64_le(b, 16, 8243112814930832742) + wr_u64_le(b, 24, 7290897292518321197) + wr_u64_le(b, 32, 26220)) & 0);

/// Writes literal "src/selfhost/source-inventory-builder.gs" (41 bytes) into buffer b.
effect(mmap) fn lit_src_s1(b:int) -> int = 41 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 8462108872506830696) + wr_u64_le(b, 16, 7311152443094819698) + wr_u64_le(b, 24, 8458373049789412462) + wr_u64_le(b, 32, 8315666305825139817) + wr_u64_le(b, 40, 0)) & 0);

/// Writes literal "src/selfhost/source-inventory-resolver.gs" (42 bytes) into buffer b.
effect(mmap) fn lit_src_s2(b:int) -> int = 42 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 8462108872506830696) + wr_u64_le(b, 16, 7311152443094819698) + wr_u64_le(b, 24, 7309955144809935982) + wr_u64_le(b, 32, 7435005814939348851) + wr_u64_le(b, 40, 115)) & 0);

/// Writes literal "src/selfhost/record-projector.gs" (33 bytes) into buffer b.
effect(mmap) fn lit_src_s3(b:int) -> int = 33 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 7162256330545393512) + wr_u64_le(b, 16, 7669474516558705263) + wr_u64_le(b, 24, 8315666305993958245) + wr_u64_le(b, 32, 0)) & 0);

/// Writes literal "src/selfhost/record-emitter.gs" (31 bytes) into buffer b.
effect(mmap) fn lit_src_s4(b:int) -> int = 31 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 7162256330545393512) + wr_u64_le(b, 16, 8388356062274941551) + wr_u64_le(b, 24, 126886998074740)) & 0);

/// Writes literal "src/selfhost/record-elf-linker.gs" (34 bytes) into buffer b.
effect(mmap) fn lit_src_s5(b:int) -> int = 34 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 7162256330545393512) + wr_u64_le(b, 16, 3271421361140298351) + wr_u64_le(b, 24, 7435005814754929004) + wr_u64_le(b, 32, 115)) & 0);

/// Writes literal "--ordinal" (10 bytes) into buffer b.
effect(mmap) fn lit_opt_ord(b:int) -> int = 10 + ((wr_u64_le(b, 0, 7020664749254716717) + wr_u64_le(b, 8, 108)) & 0);

/// Writes literal "-1" (3 bytes) into buffer b.
effect(mmap) fn lit_val_m1(b:int) -> int = 3 + ((wr_u64_le(b, 0, 12589)) & 0);

/// Writes literal "--regions" (10 bytes) into buffer b.
effect(mmap) fn lit_opt_reg(b:int) -> int = 10 + ((wr_u64_le(b, 0, 7957694959391485229) + wr_u64_le(b, 8, 115)) & 0);

/// Writes literal "2" (2 bytes) into buffer b.
effect(mmap) fn lit_val_2(b:int) -> int = 2 + ((wr_u64_le(b, 0, 50)) & 0);

/// Writes literal "--scalars" (10 bytes) into buffer b.
effect(mmap) fn lit_opt_sca(b:int) -> int = 10 + ((wr_u64_le(b, 0, 8241987958600838445) + wr_u64_le(b, 8, 115)) & 0);

/// Writes literal "0" (2 bytes) into buffer b.
effect(mmap) fn lit_val_0(b:int) -> int = 2 + ((wr_u64_le(b, 0, 48)) & 0);

/// Writes literal "8" (2 bytes) into buffer b.
effect(mmap) fn lit_val_8(b:int) -> int = 2 + ((wr_u64_le(b, 0, 56)) & 0);

/// Writes literal "--geo" (6 bytes) into buffer b.
effect(mmap) fn lit_opt_geo(b:int) -> int = 6 + ((wr_u64_le(b, 0, 478442630445)) & 0);

/// Writes literal "4194304,1048576,0" (17 bytes) into buffer b.
effect(mmap) fn lit_geo_12(b:int) -> int = 17 + ((wr_u64_le(b, 0, 3185223832935412020) + wr_u64_le(b, 8, 3185794488126943281) + wr_u64_le(b, 16, 48)) & 0);

/// Writes literal "4194304,3700000,0" (17 bytes) into buffer b.
effect(mmap) fn lit_geo_3(b:int) -> int = 17 + ((wr_u64_le(b, 0, 3185223832935412020) + wr_u64_le(b, 8, 3184097920075970355) + wr_u64_le(b, 16, 48)) & 0);

/// Writes literal "4194304,1920000,0" (17 bytes) into buffer b.
effect(mmap) fn lit_geo_4(b:int) -> int = 17 + ((wr_u64_le(b, 0, 3185223832935412020) + wr_u64_le(b, 8, 3184097920076101937) + wr_u64_le(b, 16, 48)) & 0);

/// Writes literal "2097152,1835016,0" (18 bytes) into buffer b.
effect(mmap) fn lit_geo_5(b:int) -> int = 18 + ((wr_u64_le(b, 0, 3184666372000526386) + wr_u64_le(b, 8, 3185787869531945009) + wr_u64_le(b, 16, 48)) & 0);

/// Writes literal "--region-result" (16 bytes) into buffer b.
effect(mmap) fn lit_opt_rr(b:int) -> int = 16 + ((wr_u64_le(b, 0, 7957694959391485229) + wr_u64_le(b, 8, 32770349001437741)) & 0);

/// Writes literal "--zero-owned" (13 bytes) into buffer b.
effect(mmap) fn lit_opt_zo(b:int) -> int = 13 + ((wr_u64_le(b, 0, 8011181849281441069) + wr_u64_le(b, 8, 1684369015)) & 0);

/// Writes literal "{\"mode\":\"det-compile\",\"status\":\"" (33 bytes) into buffer b.
effect(mmap) fn lit_dc_j_pre(b:int) -> int = 33 + ((wr_u64_le(b, 0, 4189022085448540795) + wr_u64_le(b, 8, 7885630519426507810) + wr_u64_le(b, 16, 8296241989811988848) + wr_u64_le(b, 24, 2466321625225912692) + wr_u64_le(b, 32, 0)) & 0);

/// Writes literal "\",\"bytes\":" (11 bytes) into buffer b.
effect(mmap) fn lit_dc_j_b(b:int) -> int = 11 + ((wr_u64_le(b, 0, 8315180351695760418) + wr_u64_le(b, 8, 14882)) & 0);

/// Writes literal ",\"det\":" (8 bytes) into buffer b.
effect(mmap) fn lit_dc_j_d(b:int) -> int = 8 + ((wr_u64_le(b, 0, 16363431961829932)) & 0);

/// Writes literal ",\"zero_libc\":" (14 bytes) into buffer b.
effect(mmap) fn lit_dc_j_z(b:int) -> int = 14 + ((wr_u64_le(b, 0, 7809082816003187244) + wr_u64_le(b, 8, 249685041769)) & 0);

/// Writes literal ",\"sha256\":\"" (12 bytes) into buffer b.
effect(mmap) fn lit_dc_j_s(b:int) -> int = 12 + ((wr_u64_le(b, 0, 3906083645759365676) + wr_u64_le(b, 8, 2243106)) & 0);

/// Writes literal "/tmp/gs-pure-boot-" (19 bytes) into buffer b.
effect(mmap) fn lit_boot_pfx(b:int) -> int = 19 + ((wr_u64_le(b, 0, 3275074807475827759) + wr_u64_le(b, 8, 8029744607739934064) + wr_u64_le(b, 16, 11636)) & 0);

/// Writes literal "gen1" (5 bytes) into buffer b.
effect(mmap) fn lit_gen1_name(b:int) -> int = 5 + ((wr_u64_le(b, 0, 829318503)) & 0);

/// Writes literal "gen2" (5 bytes) into buffer b.
effect(mmap) fn lit_gen2_name(b:int) -> int = 5 + ((wr_u64_le(b, 0, 846095719)) & 0);

/// Writes literal "FIXED_POINT_OK " (16 bytes) into buffer b.
effect(mmap) fn lit_fp_ok(b:int) -> int = 16 + ((wr_u64_le(b, 0, 5715172673958988102) + wr_u64_le(b, 8, 9090003528601161)) & 0);

/// Writes literal "B sha256=" (10 bytes) into buffer b.
effect(mmap) fn lit_fp_mid(b:int) -> int = 10 + ((wr_u64_le(b, 0, 3906083645759365186) + wr_u64_le(b, 8, 61)) & 0);

/// Writes literal "FIXED-POINT MISMATCH for " (26 bytes) into buffer b.
effect(mmap) fn lit_fp_mismatch(b:int) -> int = 26 + ((wr_u64_le(b, 0, 5715117698377599302) + wr_u64_le(b, 8, 5571877759591140937) + wr_u64_le(b, 16, 8245921731576026177) + wr_u64_le(b, 24, 32)) & 0);

/// Writes literal "ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5\n" (43 bytes) into buffer b.
effect(mmap) fn lit_boot_done(b:int) -> int = 43 + ((wr_u64_le(b, 0, 5784104472570643802) + wr_u64_le(b, 8, 6870596709979016773) + wr_u64_le(b, 16, 6076287494088574291) + wr_u64_le(b, 24, 5932458230726738527) + wr_u64_le(b, 32, 3401660601374560321) + wr_u64_le(b, 40, 2613)) & 0);

/// Writes literal "GS_ERR|E_BOOTSTRAP_FAIL|stage_build_or_atlas|check_stages_dir\n" (63 bytes) into buffer b.
effect(mmap) fn lit_boot_fail(b:int) -> int = 63 + ((wr_u64_le(b, 0, 5006967399033819975) + wr_u64_le(b, 8, 5932458230726738527) + wr_u64_le(b, 16, 8956614303635427393) + wr_u64_le(b, 24, 8458427939285988467) + wr_u64_le(b, 32, 7016452567133875305) + wr_u64_le(b, 40, 7307199781571488884) + wr_u64_le(b, 48, 7306916073211652963) + wr_u64_le(b, 56, 11486510735219)) & 0);


// ---- extended arena layout for --det-compile & --bootstrap ----
/// Returns arena offset for o_av (m + 6291456).
fn o_av(m:int) -> int = m + 6291456;
/// Returns arena offset for o_ep (m + 6292480).
fn o_ep(m:int) -> int = m + 6292480;
/// Returns arena offset for o_envstr (m + 6293504).
fn o_envstr(m:int) -> int = m + 6293504;
/// Returns arena offset for gdcc18_o_wst (m + 6294528).
fn gdcc18_o_wst(m:int) -> int = m + 6294528;
/// Returns arena offset for o_p1 (m + 6295552).
fn o_p1(m:int) -> int = m + 6295552;
/// Returns arena offset for o_p2 (m + 6296576).
fn o_p2(m:int) -> int = m + 6296576;
/// Returns arena offset for o_h1 (m + 6297600).
fn o_h1(m:int) -> int = m + 6297600;
/// Returns arena offset for o_h2 (m + 6297728).
fn o_h2(m:int) -> int = m + 6297728;
/// Returns arena offset for o_dir1 (m + 6298624).
fn o_dir1(m:int) -> int = m + 6298624;
/// Returns arena offset for o_dir2 (m + 6299648).
fn o_dir2(m:int) -> int = m + 6299648;
/// Returns arena offset for o_lbin (m + 6300672).
fn o_lbin(m:int) -> int = m + 6300672;
/// Returns arena offset for o_work (m + 6301696).
fn o_work(m:int) -> int = m + 6301696;
/// Returns arena offset for o_srcp (m + 6302720).
fn o_srcp(m:int) -> int = m + 6302720;
/// Returns arena offset for o_g1p (m + 6303744).
fn o_g1p(m:int) -> int = m + 6303744;
/// Returns arena offset for o_g2p (m + 6304768).
fn o_g2p(m:int) -> int = m + 6304768;
/// Returns arena offset for o_sdir (m + 6310000).
fn o_sdir(m:int) -> int = m + 6310000;
/// Returns arena offset for o_fb (m + 6305792 + slot * 256).
fn o_fb(m:int, slot:int) -> int = m + 6305792 + slot * 256;

/// Iterate step copying NUL-terminated src bytes into dst starting at offset.
effect(mmap) fn cstr_copy_at_step(st:int, idx:int, dst:int, src:int) -> int =
  (st & 1) == 1 ? st :
  let pos = st >> 1 in
  let ch = buf_byte(src, idx) in
  let _w = buf_set_byte(dst, pos + idx, ch) in
  ch == 0 ? (1 | ((pos + idx) << 1)) + (_w & 0) : st + (_w & 0);

/// Concatenates NUL-terminated string src onto dst buffer.
effect(mmap) fn cstr_cat_into(dst:int, pos:int, src:int, cap:int) -> int = iterate(cstr_copy_at_step, cap, pos << 1, dst, src) >> 1;

/// Joins directory and name with '/' into dst buffer.
effect(mmap) fn join_slash(dst:int, a:int, b:int) -> int =
  let p0 = cstr_cat_into(dst, 0, a, 512) in
  let _s = buf_set_byte(dst, p0, 47) in
  cstr_cat_into(dst, p0 + 1 + (_s & 0), b, 512);

/// Iterate step comparing n bytes at a and b for equality.
effect(mmap) fn gdcc18_mem_eq_step(st:int, idx:int, a:int, b:int) -> int = st == 0 ? 0 : (buf_byte(a, idx) == buf_byte(b, idx) ? 1 : 0);

/// Returns 1 if first n bytes at a and b match, else 0.
effect(mmap) fn mem_eq_n(a:int, b:int, n:int) -> int = iterate(gdcc18_mem_eq_step, n, 1, a, b);

/// Iterate step comparing 8-byte u64 words at a and b with early exit.
effect(mmap) fn gdcc_meq_u64_step(st:int, idx:int, a:int, b:int) -> int =
  st == 0 ? 0 : (buf_u64(a, idx * 8) == buf_u64(b, idx * 8) ? 1 : 0);

/// Returns 1 if first n bytes at a and b match using u64 chunks + 0..7 tail, else 0.
effect(mmap) fn gdcc_mem_eq_u64(a:int, b:int, n:int) -> int =
  n <= 0 ? 1 :
  let q = n >> 3 in
  let rem = n & 7 in
  let ok_q = q > 0 ? iterate(gdcc_meq_u64_step, q, 1, a, b) : 1 in
  ok_q == 0 ? 0 :
  rem > 0 ? iterate(gdcc18_mem_eq_step, rem, 1, a + q * 8, b + q * 8) : 1;

/// Copies file from src to dst refusing symlinks (O_NOFOLLOW).
effect(mmap, openat, read, write, close, fstat) fn copy_file_nofollow(m:int, src:int, dst:int) -> int =
  let sz = read_file_only(m, src) in
  sz < 0 ? sz :
  let wfd = sys_openat(-100, dst, 131649, 384) in
  wfd < 0 ? wfd :
  let w = sys_write(wfd, gdcc18_o_fbuf(m), sz) in
  let _cw = sys_close(wfd) in
  (w == sz ? sz : -5) + (_cw & 0);

/// Spawns child process via fork/execve and waits for its exit status.
effect(fork, execve, wait4, exit_group, mmap) fn run_child_wait(m:int, path:int, av:int, ep:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? -1 :
  pid == 0 ? (let _ex = sys_execve(path, av, ep) in sys_exit(127 + (_ex & 0))) :
  (let _z = wr_u64_le(gdcc18_o_wst(m), 0, 0) in
   let w = sys_wait4(pid, gdcc18_o_wst(m) + (_z & 0), 0, 0) in
   w < 0 ? -1 :
   (let st = rd_u64_le(gdcc18_o_wst(m), 0) & 65535 in
    (st & 127) == 0 ? ((st >> 8) & 255) : (128 + (st & 127))));

/// Iterate step scanning child stderr for compiler stage error prefix.
effect(mmap) fn v2_detect_err_stage_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? acc : (
    let b = rd_u64_le(cfg, 0) in
    let n = rd_u64_le(cfg, 8) in
    i + 6 > n ? 0 : (
      buf_byte(b, i) == 69 && buf_byte(b, i + 1) == 82 && buf_byte(b, i + 2) == 82 &&
      buf_byte(b, i + 3) == 32 && buf_byte(b, i + 4) == 83 ? (
        let d = buf_byte(b, i + 5) in
        (d >= 49 && d <= 53) ? (d - 48) : 0
      ) : 0
    )
  );

/// Classifies child stderr buffer into a compiler stage error code.
effect(mmap) fn v2_detect_err_stage(b:int, n:int, tmp:int) -> int =
  n < 6 ? 0 : (
    let _w = wr_u64_le(tmp, 0, b) + wr_u64_le(tmp, 8, n) in
    iterate(v2_detect_err_stage_step, n - 5, 0, tmp) + (_w & 0)
  );

/// Iterate step draining child stderr pipe into buffer.
effect(mmap, read, write, close) fn v2_drain_err_step(acc:int, _i:int, rfd:int, ebuf:int, cap:int) -> int =
  acc < 0 || acc >= cap ? acc : (
    let n = sys_read(rfd, ebuf + acc, cap - acc) in
    n <= 0 ? (0 - acc - 1) : (acc + n)
  );

/// Spawns child process capturing stderr pipe and returns exit status.
effect(fork, execve, wait4, pipe2, dup2, read, write, close, exit_group, mmap) fn run_child_wait_err(m:int, path:int, av:int, ep:int) -> int =
  let pf = gdcc18_o_wst(m) + 16 in
  let reset=wr_u64_le(sm_meta(m),24,0) in
  let pr = sys_pipe2(pf+(reset&0), 0) in
  pr < 0 ? run_child_wait(m, path, av, ep) : (
    let rfd = rd_u64_le(pf, 0) & 4294967295 in
    let wfd = (rd_u64_le(pf, 0) >> 32) & 4294967295 in
    let pid = sys_fork() in
    pid < 0 ? (let _c = sys_close(rfd) + sys_close(wfd) in -1 + (_c & 0)) :
    pid == 0 ? (
      let _d = sys_dup2(wfd, 2) in
      let _c = sys_close(rfd) + sys_close(wfd) in
      let _ex = sys_execve(path, av, ep) in
      sys_exit(127 + ((_d + _c + _ex) & 0))
    ) : (
      let _cw = sys_close(wfd) in
      let ebuf = m + 7010096 in
      let drained = iterate(v2_drain_err_step, 2048, 0, rfd, ebuf, 2048) in
      let en = drained < 0 ? (0 - drained - 1) : drained in
      let _cr = sys_close(rfd) in
      let _rw = en > 0 ? gdcc18_write_all(2, ebuf, en) : 0 in
      let _stg = v2_detect_err_stage(ebuf, en, gdcc18_o_tmp(m)) in
      let _ss = wr_u64_le(gdcc18_o_wst(m) + 32, 0, _stg) in
      let _sm = wr_u64_le(sm_meta(m),24,(_stg==1||_stg==2)&&en>=36?iterate(sm_diag_step,en,0,ebuf,en,_stg):0) in
      let _z = wr_u64_le(gdcc18_o_wst(m), 0, 0) in
      let w = sys_wait4(pid, gdcc18_o_wst(m) + ((_cw + _cr + _rw + _ss + _sm + _z) & 0), 0, 0) in
      w < 0 ? -1 : (
        let st = rd_u64_le(gdcc18_o_wst(m), 0) & 65535 in
        (st & 127) == 0 ? ((st >> 8) & 255) : (128 + (st & 127))
      )
    )
  );

/// Configures minimal environment array for bootstrap generation build.
effect(mmap) fn set_gen_env(m:int, gen_dir:int) -> int =
  let es = o_envstr(m) in
  let _p1 = cstr_cat_into(es, lit_env_pfx(es) - 1, gen_dir, 512) in
  let ep = o_ep(m) in
  (wr_u64_le(ep, 0, es) + wr_u64_le(ep, 8, 0) + _p1) & 0;

/// Configures environment array disabling compiler cache lookups.
effect(mmap) fn set_nocache_env(m:int) -> int =
  let b = o_envstr(m) + 640 in
  let u = wr_u64_le(b, 0, 4702707230126854983) + buf_set_byte(b, 8, 67) + buf_set_byte(b, 9, 72) + buf_set_byte(b, 10, 69) + buf_set_byte(b, 11, 61) + buf_set_byte(b, 12, 49) + buf_set_byte(b, 13, 0) in
  let ep = o_ep(m) in
  (wr_u64_le(ep, 8, b) + wr_u64_le(ep, 16, 0) + u) & 0;

/// Writes bootstrap stage ELF binary filename for index into dst.
effect(mmap) fn load_stage_bin_name(b:int, idx:int) -> int =
  idx == 0 ? lit_b_s1(b) : idx == 1 ? lit_b_s2(b) : idx == 2 ? lit_b_s3(b) : idx == 3 ? lit_b_s4(b) : lit_b_s5(b);

/// Writes bootstrap stage source filename for index into dst.
effect(mmap) fn load_stage_src_name(b:int, idx:int) -> int =
  idx == 0 ? lit_src_s1(b) : idx == 1 ? lit_src_s2(b) : idx == 2 ? lit_src_s3(b) : idx == 3 ? lit_src_s4(b) : lit_src_s5(b);

/// Iterate step forwarding extra CLI arguments into child argv array.
effect(mmap) fn copy_extra_arg_step(st:int, i:int, av:int, argc:int) -> int =
  (4 + i) >= argc ? st : (3 + i + 1) + (wr_u64_le(av, (3 + i) * 8, cli_argv_ptr(4 + i)) & 0);

/// Emits JSON diagnostic report for a deterministic compile run.
effect(mmap, write) fn emit_det_compile_json(m:int, ok:int, sz:int, det:int, zlibc:int, hptr:int) -> int =
  let b = gdcc18_o_out(m) in
  let tmp = gdcc18_o_tmp(m) in
  let p0 = lit_dc_j_pre(b) - 1 in
  let p1 = p0 + (ok == 1 ? lit_pass(b + p0) : lit_fail(b + p0)) in
  let p2 = p1 + lit_dc_j_b(b + p1) - 1 in
  let p3 = gdcc18_sbuf_u64(b, p2, sz, tmp) in
  let p4 = p3 + lit_dc_j_d(b + p3) - 1 in
  let p5 = gdcc18_sbuf_u64(b, p4, det, tmp) in
  let p6 = p5 + lit_dc_j_z(b + p5) - 1 in
  let p7 = gdcc18_sbuf_u64(b, p6, zlibc, tmp) in
  let p8 = p7 + lit_dc_j_s(b + p7) - 1 in
  let p9 = ok == 1 ? gdcc18_sbuf_raw(b, p8, hptr, 64) : p8 in
  let p10 = gdcc18_sbuf_byte(b, gdcc18_sbuf_byte(b, gdcc18_sbuf_byte(b, p9, 34), 125), 10) in
  (ok == 1 ? 0 : 1) + (gdcc18_write_all(1, b, p10) & 0);


// ---- compact pure-GS --dep bundler (10 fns) ----
/// Iterate step checking whether a module path is already in the dep list.
effect(mmap) fn bnd_has_dep_step(st:int, i:int, tmp:int, argc:int) -> int = st == 1 ? 1 : i >= argc ? 0 : gdcc18_cstr_eq(cli_argv_ptr(i), tmp) == 1 ? 1 : 0;

/// Iterate step searching bundle module table for a matching path.
effect(mmap) fn bnd_find_step(st:int, i:int, m:int, path:int) -> int =
  st >= 0 ? st : i >= rd_u64_le(m + 6320000, 0) ? -1 :
  gdcc18_cstr_eq(m + 6320128 + i * 512, path) == 1 ? i : -1;

/// Resolves an opened module's physical path for stable import identity.
effect(mmap, openat, close, readlink) fn bnd_resolved_path(m:int, path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? path :
  let tmp = gdcc18_o_stat(m) in
  let dst = tmp + 512 in
  let _p = wr_u64_le(tmp, 0, 7310238724270485551) + wr_u64_le(tmp, 8, 52108257617516) in
  let pn = gdcc18_sbuf_u64(tmp, 14 + (_p & 0), fd, tmp + 128) in
  let _z = buf_set_byte(tmp, pn, 0) in
  let n = sys_readlink(tmp + (_z & 0), dst, 511) in
  let cl = sys_close(fd) in
  (n <= 0 || n >= 511 || cl != 0) ? path :
  dst + (buf_set_byte(dst, n, 0) & 0);

/// Appends a unique physical module path to the bundle dependency table.
effect(mmap, openat, close, readlink) fn bnd_add_mod(m:int, path:int) -> int =
  let key = bnd_resolved_path(m, path) in
  cstr_len(key) > 511 ? -1 :
  let cnt = rd_u64_le(m + 6320000, 0) in
  let found = cnt > 0 ? iterate(bnd_find_step, cnt, -1, m, key) : -1 in
  found >= 0 ? found : cnt >= 64 ? -1 :
  let _cp = cstr_cat_into(m + 6320128 + cnt * 512, 0, key, 511) in
  let _em = wr_u64_le(m + 6352896, cnt * 8, 0) in
  let _wc = wr_u64_le(m + 6320000, 0, cnt + 1) in
  cnt + ((_cp + _em + _wc) & 0);

/// Iterate step finding the next newline byte in a source buffer.
effect(mmap) fn bnd_find_nl_step(st:int, i:int, buf:int, sz:int) -> int =
  (st & 1) == 1 ? st :
  let p = st >> 1 in
  p >= sz ? (sz << 1) | 1 :
  let c = buf_byte(buf, p) in
  (c == 10 || c == 0) ? (p << 1) | 1 : ((p + 1) << 1);
/// SWAR test for byte 0x00 or 0x0A in a 64-bit word.
fn gdcc_w_has_nl0(w:int) -> int =
  let m1 = 72340172838076673 in
  let hm = m1 << 7 in
  let z = ((w - m1) & (w ^ -1)) & hm in
  let x = w ^ 723401728380766730 in
  let n = ((x - m1) & (x ^ -1)) & hm in
  (z | n) != 0 ? 1 : 0;
/// Exact index of first 0x00 or 0x0A within [pos, pos+8) bounded by sz.
effect(mmap) fn gdcc_nl0_in8(buf:int, pos:int, sz:int) -> int =
  pos >= sz ? sz : (buf_byte(buf, pos) == 10 || buf_byte(buf, pos) == 0) ? pos :
  pos + 1 >= sz ? sz : (buf_byte(buf, pos + 1) == 10 || buf_byte(buf, pos + 1) == 0) ? pos + 1 :
  pos + 2 >= sz ? sz : (buf_byte(buf, pos + 2) == 10 || buf_byte(buf, pos + 2) == 0) ? pos + 2 :
  pos + 3 >= sz ? sz : (buf_byte(buf, pos + 3) == 10 || buf_byte(buf, pos + 3) == 0) ? pos + 3 :
  pos + 4 >= sz ? sz : (buf_byte(buf, pos + 4) == 10 || buf_byte(buf, pos + 4) == 0) ? pos + 4 :
  pos + 5 >= sz ? sz : (buf_byte(buf, pos + 5) == 10 || buf_byte(buf, pos + 5) == 0) ? pos + 5 :
  pos + 6 >= sz ? sz : (buf_byte(buf, pos + 6) == 10 || buf_byte(buf, pos + 6) == 0) ? pos + 6 :
  pos + 7 >= sz ? sz : (buf_byte(buf, pos + 7) == 10 || buf_byte(buf, pos + 7) == 0) ? pos + 7 : sz;
/// Iterative step helper for gdcc nl0 swar.
effect(mmap) fn gdcc_nl0_swar_step(st:int, _i:int, buf:int, sz:int) -> int =
  st < 0 || st >= sz ? st :
  st + 8 <= sz ?
    (gdcc_w_has_nl0(buf_u64(buf, st)) == 1 ? (0 - 1 - gdcc_nl0_in8(buf, st, sz)) : st + 8) :
    (0 - 1 - gdcc_nl0_in8(buf, st, sz));
/// Perform gdcc nl0 c64 (effect: mmap).
effect(mmap) fn gdcc_nl0_c64(st:int, _i:int, buf:int, sz:int) -> int =
  st < 0 || st >= sz ? st : iterate(gdcc_nl0_swar_step, 8, st, buf, sz);
/// Non-recursive hierarchical 8/64/512/4096 SWAR scanner for newline or NUL.
effect(mmap) fn gdcc_find_nl0(buf:int, pos:int, sz:int) -> int =
  let r0 = gdcc_nl0_c64(pos, 0, buf, sz) in
  r0 < 0 ? (0 - 1 - r0) :
  r0 >= sz ? sz :
  let r1 = iterate(gdcc_nl0_c64, 7, r0, buf, sz) in
  r1 < 0 ? (0 - 1 - r1) :
  r1 >= sz ? sz :
  let r2 = iterate(gdcc_nl0_c64, 56, r1, buf, sz) in
  r2 < 0 ? (0 - 1 - r2) : r2;

/// Iterate step extracting a quoted import path into scratch buffer.
effect(mmap) fn bnd_copy_imp_step(st:int, i:int, dst:int, buf:int, lim:int) -> int =
  (st & 1) == 1 ? st :
  let k = st >> 1 in
  let p = lim & 4294967295 in
  let nl = lim >> 32 in
  (p + k >= nl || k >= 500) ? (k << 1) | 1 :
  let c = buf_byte(buf, p + k) in
  (c == 32 || c == 9 || c == 13 || c == 59 || c == 34 || c == 39 || c == 0) ? (k << 1) | 1 :
  ((k + 1) << 1) + (buf_set_byte(dst, k, c) & 0);

// ---- pure-GS std/manifest.tsv alias resolver (scratch: m+6422528..6489120) ----
/// Iterate step matching a symbol name against std/manifest.tsv row.
effect(mmap) fn bnd_mf_match_step(st:int, i:int, mbuf:int, key:int, pos:int) -> int =
  st != 1 ? st :
  buf_byte(mbuf, pos + i) == buf_byte(key, i) ? 1 : 0;

/// Iterate step copying a tab-delimited column from std/manifest.tsv.
effect(mmap) fn bnd_mf_copy_col_step(st:int, i:int, mbuf:int, dst:int, pl:int) -> int =
  (st & 1) == 1 ? st :
  let k = st >> 1 in
  let p = (pl & 4294967295) + k in
  let lim = pl >> 32 in
  (p >= lim || k >= 500) ? ((k << 1) | 1) :
  let c = buf_byte(mbuf, p) in
  (c == 9 || c == 10 || c == 13 || c == 0) ? ((k << 1) | 1) :
  ((k + 1) << 1) + (buf_set_byte(dst, k, c) & 0);

/// Iterate step scanning std/manifest.tsv to resolve a std module path.
effect(mmap) fn bnd_mf_scan_step(st:int, i:int, m:int, msz:int) -> int =
  // st: bit 0 = found, bits 1..32 = pos
  (st & 1) == 1 ? st :
  let pos = st >> 1 in
  pos >= msz ? st :
  let mbuf = m + 6422528 in
  let nl = gdcc_find_nl0(mbuf, pos, msz) in
  let key = m + 6488064 in
  let klen = rd_u64_le(m + 6488576, 0) in
  let ok = (pos + klen < nl && buf_byte(mbuf, pos + klen) == 9) ?
    iterate(bnd_mf_match_step, klen, 1, mbuf, key, pos) : 0 in
  let found = ok == 1 ? (
    let tstart = pos + klen + 1 in
    let dst = m + 6488592 in
    let tlen = iterate(bnd_mf_copy_col_step, 500, 0, mbuf, dst, tstart | (nl << 32)) >> 1 in
    let _z = buf_set_byte(dst, tlen, 0) in
    tlen > 0 ? (1 + (_z & 0)) : 0
  ) : 0 in
  found == 1 ? ((pos << 1) | 1) : ((nl < msz ? nl + 1 : msz) << 1);

/// Resolves a module import path via std/manifest.tsv lookup.
effect(mmap, openat, read, close, readlink) fn bnd_try_std_manifest(m:int, imp:int, ln:int) -> int =
  let klen = (ln >= 3 && buf_byte(imp, ln - 3) == 46 && buf_byte(imp, ln - 2) == 103 && buf_byte(imp, ln - 1) == 115) ? (ln - 3) : ln in
  klen <= 0 || klen > 200 ? 0 :
  let mp = m + 6488592 in
  let _mw = wr_u64_le(mp, 0, 7597116742995047539) + wr_u64_le(mp, 8, 8535293461668259174) + buf_set_byte(mp, 16, 0) in
  let mfd = sys_openat(-100, mp + (_mw & 0), 131072, 0) in
  mfd < 0 ? 0 :
  let mbuf = m + 6422528 in
  let msz = sys_read(mfd, mbuf, 65535) in
  let _mc = sys_close(mfd) in
  msz <= 0 ? (0 + (_mc & 0)) :
  let _kz = buf_set_byte(mbuf, msz, 0) in
  let key = m + 6488064 in
  let _kc = gdcc18_mem_copy(key, imp, klen) in
  let _kl = wr_u64_le(m + 6488576, 0, klen) in
  let res = iterate(bnd_mf_scan_step, 512, 0, m, msz + ((_mc + _kz + _kc + _kl) & 0)) in
  (res & 1) == 0 ? 0 :
  let dst = m + 6488592 in
  let tfd = sys_openat(-100, dst, 131072, 0) in
  tfd < 0 ? 0 :
  let _tc = sys_close(tfd) in
  bnd_add_mod(m, dst) + 1 + (_tc & 0);

/// Temporary authored-import failure: kind, canonical module row, line, column.
/// This is independent of the optional diagnostic source-map row buffer.
fn o_bnd_import_error(m:int) -> int = m + 6489144;

/// Record only the first authored import failure in this bundle generation.
effect(mmap) fn bnd_import_fail(m:int,kind:int,line:int,col:int) -> int =
  let e=o_bnd_import_error(m) in
  rd_u64_le(e,0)!=0 ? 0 :
  (wr_u64_le(e,0,kind)+wr_u64_le(e,8,rd_u64_le(m+6354440,0))+
   wr_u64_le(e,16,line)+wr_u64_le(e,24,col))&0;

/// Recognize the established column-one import directive, not comments.
effect(mmap) fn bnd_is_authored_import(buf:int,pos:int,nl:int) -> int =
  (pos+7<=nl&&buf_byte(buf,pos)==105&&buf_byte(buf,pos+1)==109&&
   buf_byte(buf,pos+2)==112&&buf_byte(buf,pos+3)==111&&buf_byte(buf,pos+4)==114&&
   buf_byte(buf,pos+5)==116&&(buf_byte(buf,pos+6)==32||buf_byte(buf,pos+6)==9))?1:0;

/// Advance through import-specific ASCII whitespace including CRLF tail bytes.
effect(mmap) fn bnd_import_ws_s(st:int,_i:int,buf:int,nl:int) -> int =
  (st&1)!=0?st:
  let p=st>>1 in p>=nl?((p<<1)|1):
  let ch=buf_byte(buf,p) in
  (ch==32||ch==9||ch==13)?((p+1)<<1):((p<<1)|1);

/// Consume the exact remaining whitespace rather than a partial prefix.
effect(mmap) fn bnd_import_ws(buf:int,p:int,nl:int) -> int =
  p>=nl?p:(iterate(bnd_import_ws_s,nl-p,p<<1,buf,nl)>>1);

/// Parse a nonempty authored import path with matched quotes or legacy bare
/// syntax, optional semicolon/comment and complete bounded line consumption.
effect(mmap) fn bnd_parse_authored_import(m:int,buf:int,p0:int,nl:int,sz:int) -> int =
  p0>=nl||(nl<sz&&buf_byte(buf,nl)!=10)?-1:
  let c=buf_byte(buf,p0) in let quote=(c==34||c==39)?c:0 in
  let p1=p0+(quote!=0?1:0) in let imp=m+6353920 in
  let ln=iterate(bnd_copy_imp_step,500,0,imp,buf,p1|(nl<<32))>>1 in
  let end=p1+ln in
  ln<=0||end>nl||(quote!=0&&(end>=nl||buf_byte(buf,end)!=quote))?-1:
  let tail=bnd_import_ws(buf,end+(quote!=0?1:0),nl) in
  let after=tail<nl&&buf_byte(buf,tail)==59?bnd_import_ws(buf,tail+1,nl):tail in
  (after>=nl||(after+1<nl&&buf_byte(buf,after)==47&&buf_byte(buf,after+1)==47))?
   ln+(buf_set_byte(imp,ln,0)&0):-1;

/// Resolve one validated import with the established direct, standard alias,
/// then module-relative priority. Return success even for module row zero.
effect(mmap,openat,read,close,readlink) fn bnd_resolve_authored_import(m:int,imp:int,ln:int) -> int =
  let ext=(ln>=3&&buf_byte(imp,ln-3)==46&&buf_byte(imp,ln-2)==103&&buf_byte(imp,ln-1)==115)?
    buf_set_byte(imp,ln,0):(buf_set_byte(imp+ln,0,46)+buf_set_byte(imp+ln,1,103)+buf_set_byte(imp+ln,2,115)+buf_set_byte(imp+ln,3,0)) in
  let plen=cstr_len(imp+(ext&0)) in
  let fd=sys_openat(-100,imp,131072,0) in
  fd>=0?(let c=sys_close(fd) in bnd_add_mod(m+(c&0),imp)>=0?1:0):
  let r_std=(plen>4&&buf_byte(imp,0)==115&&buf_byte(imp,1)==116&&buf_byte(imp,2)==100&&buf_byte(imp,3)==47)?(
    let alt=gdcc18_o_tmp(m)+1536 in
    let alt_ok=plen+26<512?(
      let pw=wr_u64_le(alt,0,8391173024907027827)+wr_u64_le(alt,8,8315665150698156077)+
             wr_u64_le(alt,16,8461246846515442479)+wr_u64_le(alt,24,52172886996083) in
      let cp=gdcc18_mem_copy(alt+30+(pw&0),imp+4,plen-3) in
      let fd2=sys_openat(-100,alt+(cp&0),131072,0) in
      fd2>=0?(let c2=sys_close(fd2) in bnd_add_mod(m+(c2&0),alt)>=0?1:0):0):0 in
    alt_ok!=0?1:(bnd_try_std_manifest(m,imp,ln)>0?1:0)
  ):0 in
  r_std!=0?1:(
    let cidx=rd_u64_le(m+6354440,0) in
    let cpath=m+6320128+cidx*512 in let clen=cstr_len(cpath) in
    let dlen=clen>0?iterate(v2_basename_step,clen,0,cpath):0 in
    dlen<=0||dlen+plen>=512?0:(
      let rel=gdcc18_o_tmp(m)+1536 in
      let cp1=gdcc18_mem_copy(rel,cpath,dlen) in
      let cp2=cstr_cat_into(rel,dlen,imp,511) in
      let fd3=sys_openat(-100,rel+((cp1+cp2)&0),131072,0) in
      fd3>=0?(let c3=sys_close(fd3) in bnd_add_mod(m+(c3&0),rel)>=0?1:0):0
    )
  );

/// Scan one authored source line; unresolved imports are never optional.
effect(mmap,openat,read,close,fstat,readlink) fn bnd_scan_imports_step(pos:int,i:int,m:int,sz:int) -> int =
  pos>=sz||rd_u64_le(o_bnd_import_error(m),0)!=0?sz:
  let buf=gdcc18_o_fbuf(m) in let nl=gdcc_find_nl0(buf,pos,sz) in
  let resolved=bnd_is_authored_import(buf,pos,nl)!=0?(
    let p0=bnd_import_ws(buf,pos+7,nl) in
    let ln=bnd_parse_authored_import(m,buf,p0,nl,sz) in
    ln<0?bnd_import_fail(m,2,i+1,p0-pos+1):
    bnd_resolve_authored_import(m,m+6353920,ln)==0?bnd_import_fail(m,1,i+1,p0-pos+1):0
  ):0 in
  (nl<sz?nl+1:sz)+(resolved&0);

/// Revalidate the import in the exact bytes used for emission. A newly
/// discovered member after graph ordering fails closed instead of being
/// silently stripped from the emitted source.
effect(mmap,openat,read,close,fstat,readlink) fn bnd_verify_emitted_import(m:int,pos:int,i:int,sz:int) -> int =
  let before=rd_u64_le(m+6320000,0) in
  let checked=bnd_scan_imports_step(pos,i,m,sz) in
  let after=rd_u64_le(m+6320000+(checked&0),0) in
  before!=after?bnd_import_fail(m,3,0,0):0;

// ---- compact pure-GS effect(...) lowering + auto-CLI flag helpers ----
/// Copies a string literal slice into the bundle output buffer.
effect(mmap) fn bnd_copy_lit(dst:int, off:int, s:int, n:int) -> int =
  let _c = gdcc18_mem_copy(dst + off, s, n) in
  off + n + (_c & 0);

/// Appends ', ' separator to effect list buffer when needed.
effect(mmap) fn bnd_put_comma(dst:int, off:int, need:int) -> int =
  need == 0 ? off :
  let _w = buf_set_byte(dst, off, 44) + buf_set_byte(dst, off + 1, 32) in
  off + 2 + (_w & 0);

/// Appends NUL-terminated string bytes into bundle buffer.
effect(mmap) fn bnd_put_cstr_z(dst:int, off:int, s:int, n:int) -> int =
  let _c = gdcc18_mem_copy(dst + off, s, n) in
  let _z = buf_set_byte(dst, off + n, 0) in
  off + n + 1 + ((_c + _z) & 0);

/// Returns 1 if buffer byte matches expected ASCII code, else 0.
effect(mmap) fn bnd_tok_byte_eq(buf:int, off:int, len:int, i:int, ch:int) -> int = i < len && buf_byte(buf, off + i) == ch ? 1 : 0;

/// Compares a slice token against a fixed ASCII keyword.
effect(mmap) fn bnd_tok_eq(buf:int, off:int, len:int, n:int, w0:int, w1:int) -> int =
  len != n ? 0 :
  let ok0 = (n >= 1 && buf_byte(buf, off + 0) != (w0 & 255)) ||
            (n >= 2 && buf_byte(buf, off + 1) != ((w0 >> 8) & 255)) ||
            (n >= 3 && buf_byte(buf, off + 2) != ((w0 >> 16) & 255)) ||
            (n >= 4 && buf_byte(buf, off + 3) != ((w0 >> 24) & 255)) ||
            (n >= 5 && buf_byte(buf, off + 4) != ((w0 >> 32) & 255)) ||
            (n >= 6 && buf_byte(buf, off + 5) != ((w0 >> 40) & 255)) ||
            (n >= 7 && buf_byte(buf, off + 6) != ((w0 >> 48) & 255)) ||
            (n >= 8 && buf_byte(buf, off + 7) != ((w0 >> 56) & 255)) ? 0 : 1 in
  let ok1 = (n >= 9 && buf_byte(buf, off + 8) != (w1 & 255)) ||
            (n >= 10 && buf_byte(buf, off + 9) != ((w1 >> 8) & 255)) ||
            (n >= 11 && buf_byte(buf, off + 10) != ((w1 >> 16) & 255)) ||
            (n >= 12 && buf_byte(buf, off + 11) != ((w1 >> 24) & 255)) ||
            (n >= 13 && buf_byte(buf, off + 12) != ((w1 >> 32) & 255)) ? 0 : 1 in
  (ok0 == 1 && ok1 == 1) ? 1 : 0;

/// Maps an effect token name to its numeric capability bitmask bit.
effect(mmap) fn bnd_tok_bit(buf:int, off:int, len:int) -> int = // low 12 = lattice mask; 16384 = --sys-fs-dir; 65536 = pure; 131072 = other; 262144 = needs lowering
  bnd_tok_eq(buf, off, len, 4, 1701999984, 0) == 1 ? 65536 :
  bnd_tok_eq(buf, off, len, 4, 1701669236, 0) == 1 ? 262152 :
  bnd_tok_eq(buf, off, len, 5, 478660227942, 0) == 1 ? 262160 :
  bnd_tok_eq(buf, off, len, 5, 513019966310, 0) == 1 ? 262176 :
  bnd_tok_eq(buf, off, len, 7, 31634548860413294, 0) == 1 ? 262208 :
  bnd_tok_eq(buf, off, len, 7, 31635652667008366, 0) == 1 ? 262656 :
  bnd_tok_eq(buf, off, len, 3, 7169389, 0) == 1 ? 262272 :
  bnd_tok_eq(buf, off, len, 4, 1668248176, 0) == 1 ? 262400 :
  bnd_tok_eq(buf, off, len, 6, 125796981109606, 0) == 1 ? 279552 :
  bnd_tok_eq(buf, off, len, 4, 1885433197, 0) == 1 ? 128 :
  bnd_tok_eq(buf, off, len, 6, 127961812791407, 0) == 1 ? 16 :
  bnd_tok_eq(buf, off, len, 4, 1684104562, 0) == 1 ? 16 :
  bnd_tok_eq(buf, off, len, 5, 499851228006, 0) == 1 ? 16 :
  bnd_tok_eq(buf, off, len, 5, 435744764535, 0) == 1 ? 32 :
  bnd_tok_eq(buf, off, len, 5, 427055215462, 0) == 1 ? 32 :
  bnd_tok_eq(buf, off, len, 5, 491394460525, 0) == 1 ? 32 :
  bnd_tok_eq(buf, off, len, 7, 32758241320790893, 0) == 1 ? 32 :
  bnd_tok_eq(buf, off, len, 10, 8319395793416250727, 13366) == 1 ? 17424 :
  bnd_tok_eq(buf, off, len, 6, 111520460465522, 0) == 1 ? 32 :
  bnd_tok_eq(buf, off, len, 8, 8386095501601039730, 0) == 1 ? 32 :
  bnd_tok_eq(buf, off, len, 6, 118121959288437, 0) == 1 ? 32 :
  bnd_tok_eq(buf, off, len, 8, 8386102103099862645, 0) == 1 ? 32 :
  bnd_tok_eq(buf, off, len, 13, 7306913835266305123, 435627324532) == 1 ? 8 :
  bnd_tok_eq(buf, off, len, 9, 7306365213525041518, 112) == 1 ? 8 :
  bnd_tok_eq(buf, off, len, 4, 1802661734, 0) == 1 ? 256 :
  bnd_tok_eq(buf, off, len, 5, 461481404022, 0) == 1 ? 256 :
  bnd_tok_eq(buf, off, len, 6, 111559148140645, 0) == 1 ? 256 :
  bnd_tok_eq(buf, off, len, 5, 225291362679, 0) == 1 ? 256 :
  bnd_tok_eq(buf, off, len, 5, 216450230640, 0) == 1 ? 256 :
  bnd_tok_eq(buf, off, len, 6, 110404021020007, 0) == 1 ? 256 :
  bnd_tok_eq(buf, off, len, 6, 127978942197619, 0) == 1 ? 64 :
  bnd_tok_eq(buf, off, len, 7, 32760384594014051, 0) == 1 ? 64 :
  bnd_tok_eq(buf, off, len, 4, 1684957538, 0) == 1 ? 64 :
  bnd_tok_eq(buf, off, len, 6, 121382024472940, 0) == 1 ? 64 :
  bnd_tok_eq(buf, off, len, 6, 128026086171489, 0) == 1 ? 64 :
  131072;

/// Iterate step locating closing ')' of an effect(...) annotation.
effect(mmap) fn bnd_find_rp_step(st:int, i:int, buf:int, rp_lim:int) -> int =
  (st & 1) == 1 ? st :
  let p = st >> 1 in
  p >= rp_lim ? (rp_lim << 1) | 1 :
  buf_byte(buf, p) == 41 ? (p << 1) | 1 : ((p + 1) << 1);

/// Iterate step advancing past ASCII whitespace bytes.
effect(mmap) fn bnd_skip_ws_step(st:int, i:int, buf:int, lim:int) -> int =
  (st & 1) == 1 ? st :
  let p = st >> 1 in
  p >= lim ? (p << 1) | 1 :
  let c = buf_byte(buf, p) in
  (c == 32 || c == 9) ? ((p + 1) << 1) : (p << 1) | 1;

/// Iterate step advancing to the end of an identifier token.
effect(mmap) fn bnd_find_tok_end_step(st:int, i:int, buf:int, lim:int) -> int =
  (st & 1) == 1 ? st :
  let p = st >> 1 in
  p >= lim ? (p << 1) | 1 :
  let c = buf_byte(buf, p) in
  (c == 44 || c == 32 || c == 9 || c == 41) ? (p << 1) | 1 : ((p + 1) << 1);

/// Iterate step parsing effect tokens inside effect(...).
effect(mmap) fn bnd_scan_eff_toks_step(st:int, i:int, buf:int, lim:int) -> int =
  // st: low 32 = cur pos, high 32 = acc bits
  let pos = st & 4294967295 in
  let acc = st >> 32 in
  pos >= lim ? st :
  let p0 = iterate(bnd_skip_ws_step, 128, pos << 1, buf, lim) >> 1 in
  p0 >= lim ? (lim | (acc << 32)) :
  let c0 = buf_byte(buf, p0) in
  c0 == 44 ? ((p0 + 1) | (acc << 32)) :
  let p1 = iterate(bnd_find_tok_end_step, 128, p0 << 1, buf, lim) >> 1 in
  let tb = p1 > p0 ? bnd_tok_bit(buf, p0, p1 - p0) : 0 in
  let nxt = p1 < lim && buf_byte(buf, p1) == 44 ? p1 + 1 : p1 in
  nxt | ((acc | tb) << 32);

/// Appends syscall names corresponding to an effect bitmask.
effect(mmap) fn bnd_append_eff_sys(dst:int, off:int, bits:int) -> int =
  let o0 = off in
  let o1 = (bits & 48) != 0 ? (
    let p = bnd_put_comma(dst, o0, o0 > 7 ? 1 : 0) in
    let _w = wr_u64_le(dst, p, 2318355870001754223) + wr_u64_le(dst, p + 8, 7810121553825326450) +
             wr_u64_le(dst, p + 16, 8391162819091198831) + wr_u64_le(dst, p + 24, 29793) in
    p + 26 + (_w & 0)
  ) : o0 in
  let o2 = (bits & 32) != 0 ? (
    let p = bnd_put_comma(dst, o1, o1 > 7 ? 1 : 0) in
    let _w = wr_u64_le(dst, p, 435744764535) in
    p + 5 + (_w & 0)
  ) : o1 in
  let o3 = (bits & 128) != 0 ? (
    let p = bnd_put_comma(dst, o2, o2 > 7 ? 1 : 0) in
    let _w = wr_u64_le(dst, p, 1885433197) in
    p + 4 + (_w & 0)
  ) : o2 in
  let o4 = o3 in
  let o5 = (bits & 8) != 0 ? (
    let p = bnd_put_comma(dst, o4, o4 > 7 ? 1 : 0) in
    let _w = wr_u64_le(dst, p, 7306913835266305123) + wr_u64_le(dst, p + 8, 7935391357565760628) +
             wr_u64_le(dst, p + 16, 8098991021363261025) in
    p + 24 + (_w & 0)
  ) : o4 in
  let o6 = (bits & 256) != 0 ? (
    let p = bnd_put_comma(dst, o5, o5 > 7 ? 1 : 0) in
    let _w = wr_u64_le(dst, p, 8675375632352440166) + wr_u64_le(dst, p + 8, 7023117518960485221) +
             wr_u64_le(dst, p + 16, 8100128688285447273) + wr_u64_le(dst, p + 24, 8103213123142169189) +
             wr_u64_le(dst, p + 32, 25705) in
    p + 34 + (_w & 0)
  ) : o5 in
  let o7 = (bits & 1024) != 0 ? (
    let p = bnd_put_comma(dst, o6, o6 > 7 ? 1 : 0) in
    let _w = wr_u64_le(dst, p, 8319395793416250727) + wr_u64_le(dst, p + 8, 13366) in
    p + 10 + (_w & 0)
  ) : o6 in
  let o8 = (bits & 64) != 0 ? (
    let p = bnd_put_comma(dst, o7, o7 > 7 ? 1 : 0) in
    let _w = wr_u64_le(dst, p, 2318355887131160435) +
             wr_u64_le(dst, p + 8, 2318350453880808819) +
             wr_u64_le(dst, p + 16, 7885647256947484018) +
             wr_u64_le(dst, p + 24, 7165072475925192748) +
             wr_u64_le(dst, p + 32, 7593667297004253035) +
             wr_u64_le(dst, p + 40, 8391166443838530670) +
             wr_u64_le(dst, p + 48, 7305792289327836773) +
             wr_u64_le(dst, p + 56, 7957688056418694256) +
             wr_u64_le(dst, p + 64, 8098914880199026030) +
             wr_u64_le(dst, p + 72, 7018141365455055983) +
             wr_u64_le(dst, p + 80, 8030029324456387956) +
             wr_u64_le(dst, p + 88, 2318347155328167020) +
             wr_u64_le(dst, p + 96, 7023187063187927141) +
             wr_u64_le(dst, p + 104, 7812741980947772521) +
             wr_u64_le(dst, p + 112, 28555895044775980) in
    p + 119 + (_w & 0)
  ) : o7 in
  let o9 = (bits & 512) != 0 ? (
    let p = bnd_put_comma(dst, o8, o8 > 7 ? 1 : 0) in
    let _w = wr_u64_le(dst, p, 3202169790335837550) +
             wr_u64_le(dst, p + 8, 3201905834781405984) +
             wr_u64_le(dst, p + 16, 8030593744214782496) +
             wr_u64_le(dst, p + 24, 3198803034236791917) +
             wr_u64_le(dst, p + 32, 7738151126417371936) +
             wr_u64_le(dst, p + 40, 7630959) in
    p + 43 + (_w & 0)
  ) : o8 in
  let p_eg = bnd_put_comma(dst, o9, o9 > 7 ? 1 : 0) in
  let _w_eg = wr_u64_le(dst, p_eg, 8030594745227638885) + wr_u64_le(dst, p_eg + 8, 28789) in
  p_eg + 10 + (_w_eg & 0);

/// Emits normalized effect(...) header line for bundled source.
effect(mmap, openat, read, write, close, fstat) fn bnd_emit_eff_line(m:int, out_fd:int, buf:int, pos:int, nl:int, sz:int,line:int) -> int =
  let has_nl = nl < sz ? 1 : 0 in
  let rp = iterate(bnd_find_rp_step, 512, (pos + 7) << 1, buf, nl) >> 1 in
  rp >= nl ? (let sm=sm_append(m,nl-pos+has_nl,line,1) in gdcc_bbuf_put(m+(sm&0), out_fd, buf + pos, nl - pos + has_nl)) :
  let raw_bits = iterate(bnd_scan_eff_toks_step, 32, (pos + 7) | 0, buf, rp) >> 32 in
  let lbits = (raw_bits & 65535) | ((raw_bits & 256) != 0 ? 32 : 0) in
  let has_pure = (raw_bits & 65536) != 0 ? 1 : 0 in
  let has_other = (raw_bits & 131072) != 0 ? 1 : 0 in
  let eff_add = (raw_bits & 18424) | ((raw_bits & 256) != 0 ? 32 : 0) in
  let _um = wr_u64_le(m + 6354432, 0, rd_u64_le(m + 6354432, 0) | eff_add) in
  let _ip = wr_u64_le(m + 6489128, 0, (has_pure == 1 && (raw_bits & 576) == 0) ? 1 : 0) in
  let _ign_hp = (has_pure + has_other + _ip) & 0 in
  let aft = iterate(bnd_skip_ws_step, 64, (rp + 1) << 1, buf, nl) >> 1 in
  let rem_len = nl > aft ? (nl - aft) : 0 in
  let dst = m + 6355000 in
  let _h = wr_u64_le(dst, 0, 11386969320220261) in
  let p1 = bnd_append_eff_sys(dst, 7 + (_h & 0), lbits) in
  let _c0 = buf_set_byte(dst, p1, 41) in
  let p2 = p1 + 1 + (_c0 & 0) in
  let _sp = rem_len > 0 ? buf_set_byte(dst, p2, 32) : 0 in
  let p3 = rem_len > 0 ? p2 + 1 + (_sp & 0) : p2 in
  let _rm = rem_len > 0 ? gdcc18_mem_copy(dst + p3, buf + aft, rem_len) : 0 in
  let p4 = p3 + rem_len + (_rm & 0) in
  let _nlw = has_nl == 1 ? buf_set_byte(dst, p4, 10) : 0 in
  let p5 = p4 + has_nl + (_nlw & 0) in
  let sm0=sm_append(m,p3,0,0) in
  let sm1=sm_append(m+(sm0&0),rem_len+has_nl,line,aft-pos+1) in
  gdcc_bbuf_put(m+(sm1&0), out_fd, dst, p5) + ((_um + _ign_hp) & 0);

/// Iterate step scanning source text for socket syscall usage.
effect(mmap) fn bnd_find_sock_step(st:int, i:int, buf:int, pl:int) -> int =
  st == 1 ? 1 :
  let pos = pl & 4294967295 in
  let p = pos + i in
  (buf_byte(buf, p) == 115 && buf_byte(buf, p + 1) == 121 && buf_byte(buf, p + 2) == 115 &&
   buf_byte(buf, p + 3) == 95 && buf_byte(buf, p + 4) == 115 && buf_byte(buf, p + 5) == 111 &&
   buf_byte(buf, p + 6) == 99 && buf_byte(buf, p + 7) == 107 && buf_byte(buf, p + 8) == 101 &&
   buf_byte(buf, p + 9) == 116 && buf_byte(buf, p + 10) == 40) ? 1 : 0;

/// Iterate step scanning source text for getdents64 usage.
effect(mmap) fn bnd_find_gd_step(st:int, i:int, buf:int, pl:int) -> int =
  st == 1 ? 1 :
  let pos = pl & 4294967295 in
  let p = pos + i in
  (buf_byte(buf, p) == 115 && buf_byte(buf, p + 1) == 121 && buf_byte(buf, p + 2) == 115 &&
   buf_byte(buf, p + 3) == 95 && buf_byte(buf, p + 4) == 103 && buf_byte(buf, p + 5) == 101 &&
   buf_byte(buf, p + 6) == 116 && buf_byte(buf, p + 7) == 100 && buf_byte(buf, p + 8) == 101 &&
   buf_byte(buf, p + 9) == 110 && buf_byte(buf, p + 10) == 116 && buf_byte(buf, p + 11) == 115 &&
   buf_byte(buf, p + 12) == 54 && buf_byte(buf, p + 13) == 52 && buf_byte(buf, p + 14) == 40) ? 1 : 0;

/// Iterate step emitting non-import lines of a module into bundle.
effect(mmap, openat, read, write, close, fstat, readlink) fn bnd_emit_lines_step(pos:int, i:int, m:int, out_fd:int, sz:int) -> int =
  pos >= sz || rd_u64_le(o_bnd_import_error(m),0)!=0 ? sz :
  let buf = gdcc18_o_fbuf(m) in
  let nl = gdcc_find_nl0(buf, pos, sz) in
  let is_imp=bnd_is_authored_import(buf,pos,nl) in
  let is_eff = (is_imp == 0 && pos + 7 <= sz && buf_byte(buf, pos) == 101 && buf_byte(buf, pos + 1) == 102 &&
    buf_byte(buf, pos + 2) == 102 && buf_byte(buf, pos + 3) == 101 &&
    buf_byte(buf, pos + 4) == 99 && buf_byte(buf, pos + 5) == 116 &&
    buf_byte(buf, pos + 6) == 40) ? 1 : 0 in
  let has_gd = (is_imp == 0 && is_eff == 0 && (nl - pos) >= 15) ?
    (iterate(bnd_find_gd_step, (nl - pos) - 14, 0, buf, pos | (nl << 32)) & 1) : 0 in
  let has_sk = (is_imp == 0 && is_eff == 0 && rd_u64_le(m + 6489128, 0) == 1 && (nl - pos) >= 11) ?
    (iterate(bnd_find_sock_step, (nl - pos) - 10, 0, buf, pos | (nl << 32)) & 1) : 0 in
  let _usk = has_sk == 1 ? wr_u64_le(m + 6489136, 0, 1) : 0 in
  let _ugd = (has_gd == 1 ? wr_u64_le(m + 6354432, 0, rd_u64_le(m + 6354432, 0) | 17408) : 0) + (_usk & 0) in
  let invalid=nl<sz&&buf_byte(buf,nl)!=10?sm_invalid(m):0 in
  let _w = is_imp == 1 ? bnd_verify_emitted_import(m,pos,i,sz) :
    is_eff == 1 ? bnd_emit_eff_line(m+(invalid&0), out_fd, buf, pos, nl, sz,i+1) :
    (let sm=sm_append(m+(invalid&0),nl-pos+(nl<sz?1:0),i+1,1) in
      gdcc_bbuf_put(m+(sm&0), out_fd, buf + pos, nl - pos + (nl < sz ? 1 : 0)) + (_ugd & 0)) in
  let _bad=_w<0?sm_invalid(m):0 in
  (nl < sz ? nl + 1 : sz) + ((_w+_bad) & 0);

/// Iterate step transitively scanning imports for all queued modules.
effect(mmap, openat, read, close, fstat, readlink) fn bnd_scan_all_step(st:int, i:int, m:int) -> int =
  i >= rd_u64_le(m + 6320000, 0) || rd_u64_le(o_bnd_import_error(m),0)!=0 ? st :
  let ci=wr_u64_le(m+6354440,0,i) in
  let sz=read_file_only(m+(ci&0),m+6320128+i*512) in
  sz<0?st+(bnd_import_fail(m,3,0,0)&0):
  sz==0?st:
  let consumed=iterate(bnd_scan_imports_step,sz<16384?sz:16384,0,m,sz) in
  consumed!=sz?st+(bnd_import_fail(m,3,0,0)&0):st+(consumed&0);

/// Iterate step concatenating resolved module contents into bundle.
effect(mmap, openat, read, write, close, fstat, readlink) fn bnd_emit_step(acc:int, i:int, m:int, out_fd:int, lim:int) -> int =
  let base = lim & 65535 in
  let ntot = (lim >> 16) & 65535 in
  let idx = ((lim >> 32) & 1) != 0 ? base - i : base + i in
  acc < 0 || idx < 0 || idx >= ntot ? acc :
  (((lim >> 33) & 1) != 0 && idx == rd_u64_le(sm_meta(m),32)) ? acc :
  rd_u64_le(m + 6352896, idx * 8) == 1 ? acc :
  let _mk = wr_u64_le(m + 6352896, idx * 8, 1)+wr_u64_le(sm_meta(m),16,idx)+wr_u64_le(m+6354440,0,idx) in
  let sz = read_file_only(m + (_mk & 0), m + 6320128 + idx * 512) in
  sz < 0 ? -1 :
  let e = sz > 0 ? iterate(bnd_emit_lines_step, 16384, 0, m, out_fd, sz) : 0 in
  e != sz || rd_u64_le(o_bnd_import_error(m+(e&0)),0)!=0 ? -1 :
  let wn = gdcc_bbuf_put1(m + (e & 0), out_fd, 10) in
  wn < 0 ? -1 : acc + (sm_append(m,1,0,0) & 0);

/// Emit all dependencies in canonical order, then the authored root exactly once.
/// Store its actual merged byte floor for the inventory-stage ownership proof.
effect(mmap, openat, read, write, close, fstat, readlink) fn bnd_emit_root_last(m:int, out_fd:int, ntot:int) -> int =
  let t = sm_meta(m) in let entry = rd_u64_le(t,32) in let initial = rd_u64_le(t,40) in
  entry < 0 || entry >= ntot || initial <= 0 || initial > ntot ? -1 :
  let e1 = ntot > initial ? iterate(bnd_emit_step, ntot-initial, 0, m, out_fd,
    (ntot-1) | (ntot << 16) | (1 << 32) | (1 << 33)) : 0 in
  let e2 = e1 < 0 ? e1 : iterate(bnd_emit_step, ntot, e1, m+(e1&0), out_fd,
    (ntot << 16) | (1 << 33)) in
  e2 < 0 ? -1 :
  let floor = rd_u64_le(t + (e2 & 0),0) in let mark = wr_u64_le(t,48,floor) in
  let e3 = bnd_emit_step(0,0,m+(mark&0),out_fd,entry|(ntot<<16)) in
  e3 < 0 ? -1 :
  let fl = gdcc_bbuf_flush(m+(e3&0),out_fd) in
  fl < 0 ? -1 :
  let st=gdcc18_o_stat(m) in let fs=sys_fstat(out_fd,st+(fl&0)) in
  fs<0||rd_u64_le(st+(fs&0),48)!=rd_u64_le(t,0)||rd_u64_le(t,0)<=floor ? -1 : 0;

/// Iterate step seeding explicit --dep CLI paths into module table.
effect(mmap, openat, close, readlink) fn bnd_seed_deps_step(st:int, i:int, m:int, argc:int, start_idx:int) -> int =
  let idx = start_idx + i in
  idx + 1 >= argc ? st :
  gdcc18_cstr_eq(cli_argv_ptr(idx), gdcc18_o_tmp(m) + 1024) == 1 ?
    bnd_add_mod(m, cli_argv_ptr(idx + 1)) + (st & 0) : st;

/// Resolves transitive imports and writes single-file bundle to disk.
effect(mmap, openat, read, write, close, fstat, getpid, readlink) fn bnd_prepare(m:int, src:int, start_idx:int, argc:int) -> int =
  let flg = gdcc18_o_tmp(m) + 1024 in
  let _lf = buf_set_byte(flg, 0, 45) + buf_set_byte(flg, 1, 45) + buf_set_byte(flg, 2, 100) + buf_set_byte(flg, 3, 101) + buf_set_byte(flg, 4, 112) + buf_set_byte(flg, 5, 0) in
  let _dep_ign = (_lf & 0) in
  let _zc = sm_reset(m)+wr_u64_le(o_bnd_import_error(m),0,0)+wr_u64_le(m + 6320000, 0, 0) + wr_u64_le(m + 6354432, 0, 0) + wr_u64_le(m + 6489128, 0, 0) + wr_u64_le(m + 6489136, 0, 0) + wr_u64_le(gdcc_o_bpos(m), 0, 0) in
  let _sd = start_idx < argc ? iterate(bnd_seed_deps_step, argc - start_idx, 0, m, argc, start_idx) : 0 in
  let entry=bnd_add_mod(m+((_zc+_sd)&0),src) in
  entry < 0 ? -1 :
  let initial=rd_u64_le(m+6320000+(entry&0),0) in
  let _as=wr_u64_le(sm_meta(m),32,entry)+wr_u64_le(sm_meta(m),40,initial) in
  let _sc = iterate(bnd_scan_all_step, 64, 0, m+(_as&0)) in
  let ntot = rd_u64_le(m + 6320000, 0) + ((_as + _sc) & 0) in
  rd_u64_le(o_bnd_import_error(m+(_sc&0)),0)!=0 ? -1 :
  let bp = m + 6353408 in
  let _p0 = wr_u64_le(bp, 0, 6877954509372224559) + buf_set_byte(bp, 8, 98) + buf_set_byte(bp, 9, 110) + buf_set_byte(bp, 10, 100) + buf_set_byte(bp, 11, 95) in
  let p1 = gdcc18_sbuf_u64(bp, 12 + (_p0 & 0), sys_getpid(), gdcc18_o_tmp(m)) in
  let _p2 = buf_set_byte(bp + p1, 0, 46) + buf_set_byte(bp + p1, 1, 103) + buf_set_byte(bp + p1, 2, 115) + buf_set_byte(bp + p1, 3, 0) in
  let out_fd = sys_openat(-100, bp + (_p2 & 0), 131649, 420) in
  out_fd < 0 ? -1 :
  let emitted=bnd_emit_root_last(m,out_fd,ntot) in
  let cl=sys_close(out_fd+(emitted&0)) in
  emitted<0||cl!=0 ? -1 : 1;

/// Iterate step copying CLI args while stripping --dep flags.
effect(mmap) fn copy_nodep_step(st:int, i:int, m:int, start_idx:int, argc:int) -> int =
  let cur = st & 65535 in
  let out_n = (st >> 16) & 65535 in
  cur >= argc ? st :
  gdcc18_cstr_eq(cli_argv_ptr(cur), gdcc18_o_tmp(m) + 1024) == 1 ?
    ((cur + 2) | (out_n << 16)) :
  dcli_is_diag_json(cli_argv_ptr(cur), gdcc18_o_tmp(m) + 1088) == 1 ?
    ((cur + 1) | (out_n << 16)) :
    let _w = wr_u64_le(o_av(m), out_n * 8, cli_argv_ptr(cur)) in
    ((cur + 1) | ((out_n + 1) << 16)) + (_w & 0);

/// Iterate step scanning CLI args for bundle/mode/effect flags.
effect(mmap) fn bnd_scan_flags_step(st:int, i:int, av:int, n:int) -> int =
  // bit 0 = has --cli, bit 1 = has --effect-mask, bit 2 = has --regions / --region-result
  3 + i >= n ? st :
  let p = rd_u64_le(av, (3 + i) * 8) in
  let h_cli = (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
    buf_byte(p, 3) == 108 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 0) ? 1 : 0 in
  let h_eff = (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 101 &&
    buf_byte(p, 3) == 102 && buf_byte(p, 4) == 102 && buf_byte(p, 5) == 101 &&
    buf_byte(p, 6) == 99 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 45 &&
    buf_byte(p, 9) == 109 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 115 &&
    buf_byte(p, 12) == 107 && buf_byte(p, 13) == 0) ? 2 : 0 in
  let h_reg = (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 &&
    buf_byte(p, 3) == 101 && buf_byte(p, 4) == 103 && buf_byte(p, 5) == 105 &&
    buf_byte(p, 6) == 111 && buf_byte(p, 7) == 110 &&
    ((buf_byte(p, 8) == 115 && buf_byte(p, 9) == 0) ||
     (buf_byte(p, 8) == 45 && buf_byte(p, 9) == 114 && buf_byte(p, 10) == 101 &&
      buf_byte(p, 11) == 115 && buf_byte(p, 12) == 117 && buf_byte(p, 13) == 108 &&
      buf_byte(p, 14) == 116 && buf_byte(p, 15) == 0))) ? 4 : 0 in
  st | h_cli | h_eff | h_reg;

/// Appends automatic --cli flag when compiling a CLI target.
effect(mmap) fn bnd_append_auto_cli(m:int, av:int, next_idx:int, use_bnd:int) -> int =
  let raw_eff = rd_u64_le(m + 6354432, 0) in
  let eff_mask = raw_eff & 4095 in
  let has_sfd = ((raw_eff & 16384) != 0 && (eff_mask & 48) != 0) ? 1 : 0 in
  use_bnd != 1 || eff_mask == 0 ? next_idx :
  let fl = iterate(bnd_scan_flags_step, next_idx > 3 ? (next_idx - 3) : 0, 0, av, next_idx) in
  let has_cli = fl & 1 in
  let has_eff = fl & 2 in
  let has_reg = fl & 4 in
  let sb = m + 7021056 in
  let p_em_flag = sb in
  let p_em_val = sb + 128 in
  let elen = gdcc18_sbuf_u64(p_em_val, 0, eff_mask, gdcc18_o_tmp(m)) in
  let _ez = buf_set_byte(p_em_val, elen, 0) in
  let _ef0 = wr_u64_le(p_em_flag, 0, 8386658421572971821) + wr_u64_le(p_em_flag, 8, 461497265453) + (_ez & 0) in
  (has_cli == 0 && has_reg == 0 && (eff_mask & 1016) != 0) ? (
    let p_cli = sb + 176 in
    let _sb = wr_u64_le(p_cli, 0, 452790005037) in
    let p_reg = sb + 40 in
    let _s2 = wr_u64_le(p_reg, 0, 7957694959391485229) + wr_u64_le(p_reg, 8, 115) in
    let p_sca = sb + 56 in
    let _s4 = wr_u64_le(p_sca, 0, 8241987958600838445) + wr_u64_le(p_sca, 8, 115) in
    let p_zer = sb + 68 in
    let _s5 = buf_set_byte(p_zer, 0, 48) + buf_set_byte(p_zer, 1, 0) in
    let p_sfd = sb + 192 in
    let _sf = wr_u64_le(p_sfd, 0, 8315383735968279853) + wr_u64_le(p_sfd, 8, 1919509549) in
    let _wr =
      wr_u64_le(av, (next_idx + 0) * 8, p_cli) +
      wr_u64_le(av, (next_idx + 1) * 8, p_reg) + wr_u64_le(av, (next_idx + 2) * 8, p_zer) +
      wr_u64_le(av, (next_idx + 3) * 8, p_sca) + wr_u64_le(av, (next_idx + 4) * 8, p_zer) in
    let n1 = next_idx + 5 in
    let _ws = has_sfd == 1 ? wr_u64_le(av, n1 * 8, p_sfd) : 0 in
    let n2 = n1 + has_sfd in
    let _we = has_eff == 0 ?
      (wr_u64_le(av, (n2 + 0) * 8, p_em_flag) + wr_u64_le(av, (n2 + 1) * 8, p_em_val)) : 0 in
    n2 + (has_eff == 0 ? 2 : 0) + ((_ef0 + _sb + _s2 + _s4 + _s5 + _sf + _wr + _ws + _we) & 0)
  ) :
  (has_eff == 0) ? (
    let _we = wr_u64_le(av, (next_idx + 0) * 8, p_em_flag) + wr_u64_le(av, (next_idx + 1) * 8, p_em_val) in
    next_idx + 2 + ((_ef0 + _we) & 0)
  ) : next_idx;


/// Parse whether an explicit ordinal is a terminated negative decimal, excluding -0.
effect(mmap) fn bnd_negative_ordinal_step(st:int,i:int,p:int) -> int =
  (st&2)!=0 ? st :
  let c=buf_byte(p,i+1) in c==0 ? st|2 :
  c<48||c>57 ? 6 : st|(c!=48?1:0);

/// Collect the last explicit ordinal policy without changing nonnegative selection.
effect(mmap) fn bnd_ordinal_policy_step(st:int,i:int,av:int,n:int,flag:int) -> int =
  let k=i+3 in k>=n ? st :
  let p=rd_u64_le(av,k*8) in gdcc18_cstr_eq(p,flag)!=1 ? st :
  k+1>=n ? 2 :
  let v=rd_u64_le(av,(k+1)*8) in
  (buf_byte(v,0)==45&&iterate(bnd_negative_ordinal_step,64,0,v)==3)?1:2;

/// Encode the exact emitted root start in the reserved automatic ordinal range.
effect(mmap) fn bnd_write_entry_ordinal(m:int) -> int =
  let floor=rd_u64_le(sm_meta(m),48) in let buf=m+7021392 in
  let n=sbuf_i64(buf,0,0-1000000000-floor,gdcc18_o_tmp(m)) in buf_set_byte(buf,n,0)&0;

/// Default and negative-auto selection require a root-owned canonical entry receipt.
effect(mmap) fn bnd_append_entry_guard(m:int,av:int,n:int,use_bnd:int) -> int =
  use_bnd!=1 ? n :
  let flag=m+7021376 in let f=lit_opt_ord(flag) in
  let policy=iterate(bnd_ordinal_policy_step,n>3?n-3:0,0,av,n,flag+(f&0)) in
  policy==2 ? n :
  let v=bnd_write_entry_ordinal(m) in
  let w=wr_u64_le(av,n*8,flag)+wr_u64_le(av,(n+1)*8,m+7021392)+wr_u64_le(m+7021416,0,1) in
  n+2+((v+w)&0);

// ---- Wave 3: automatic std/*.gs retry via gs_dep_resolver.elf on E_S1_PARSE ----
/// Writes literal "/usr/local/libexec/gs/gs_dep_resolver.elf" into buffer b.
effect(mmap) fn v2_lit_dep_resolver_path(b:int) -> int =
  // "/usr/local/libexec/gs/gs_dep_resolver.elf\0" (41 chars + NUL)
  let _w =
    wr_u64_le(b, 0, 7165064483209180463) +
    wr_u64_le(b, 8, 8675448462125263969) +
    wr_u64_le(b, 16, 8315667409661813605) +
    wr_u64_le(b, 24, 8315178041242641503) +
    wr_u64_le(b, 32, 7810700197607402607) +
    buf_set_byte(b, 40, 102) + buf_set_byte(b, 41, 0) in
  41 + (_w & 0);

/// Writes literal "AUTO_DEP: resolved " into buffer b.
effect(mmap) fn v2_lit_autodep_msg(b:int) -> int =
  // "AUTO_DEP: resolved " (19 bytes)
  let _w =
    wr_u64_le(b, 0, 5784104472570778945) +
    wr_u64_le(b, 8, 8533317935374147642) +
    buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 100) + buf_set_byte(b, 18, 32) in
  19 + (_w & 0);

/// Writes literal " std/*.gs\n" into buffer b.
effect(mmap) fn v2_lit_autodep_suf(b:int) -> int =
  // " std/*.gs\n" (10 bytes)
  let _w =
    wr_u64_le(b, 0, 7434926417872450336) +
    buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 10) in
  10 + (_w & 0);

/// Runs dependency resolver ELF to discover missing source imports.
effect(mmap, fork, execve, wait4, pipe2, dup2, read, close, exit_group) fn v2_run_dep_resolver(m:int, srcp:int, obuf:int) -> int =
  let pbin = m + 7014000 in
  let _pb = v2_lit_dep_resolver_path(pbin) in
  let av = m + 7014128 in
  let _a = (wr_u64_le(av, 0, pbin) + wr_u64_le(av, 8, srcp) + wr_u64_le(av, 16, 0) + _pb) & 0 in
  let pf = gdcc18_o_wst(m) + 16 in
  let pr = sys_pipe2(pf, 0) in
  pr < 0 ? 0 : (
    let rfd = rd_u64_le(pf, 0) & 4294967295 in
    let wfd = (rd_u64_le(pf, 0) >> 32) & 4294967295 in
    let pid = sys_fork() in
    pid < 0 ? (let _c = sys_close(rfd) + sys_close(wfd) in 0 + (_c & 0)) :
    pid == 0 ? (
      let _d = sys_dup2(wfd, 1) in
      let _c = sys_close(rfd) + sys_close(wfd) in
      let _ex = sys_execve(pbin, av + _a, o_ep(m)) in
      sys_exit(127 + ((_d + _c + _ex) & 0))
    ) : (
      let _cw = sys_close(wfd) in
      let drained = iterate(v2_drain_err_step, 4096, 0, rfd, obuf, 4096) in
      let n = drained < 0 ? (0 - drained - 1) : drained in
      let _cr = sys_close(rfd) in
      let _z = wr_u64_le(gdcc18_o_wst(m), 0, 0) in
      let w = sys_wait4(pid, gdcc18_o_wst(m) + ((_cw + _cr + _z) & 0), 0, 0) in
      w < 0 ? 0 : (
        let st = rd_u64_le(gdcc18_o_wst(m), 0) & 65535 in
        ((st & 127) == 0 && ((st >> 8) & 255) == 0) ? n : 0
      )
    )
  );

/// Iterate step zeroing emitted dependency table slots.
effect(mmap) fn v2_clear_emit_step(acc:int, i:int, m:int, ntot:int) -> int = i >= ntot ? acc : (acc + (wr_u64_le(m + 6352896, i * 8, 0) & 0));

/// Iterate step parsing resolver stdout lines into --dep entries.
effect(mmap, openat, close, readlink) fn v2_parse_autodep_step(st:int, _i:int, m:int, obuf:int, olen:int) -> int =
  let pos = st & 65535 in
  let added = (st >> 16) & 65535 in
  pos >= olen ? st : (
    let nl = gdcc_find_nl0(obuf, pos, olen) in
    let llen = nl - pos in
    let is_dep = (llen > 10 &&
      buf_byte(obuf, pos) == 45 && buf_byte(obuf, pos + 1) == 45 &&
      buf_byte(obuf, pos + 2) == 100 && buf_byte(obuf, pos + 3) == 101 &&
      buf_byte(obuf, pos + 4) == 112 && buf_byte(obuf, pos + 5) == 32 &&
      buf_byte(obuf, pos + 6) == 115 && buf_byte(obuf, pos + 7) == 116 &&
      buf_byte(obuf, pos + 8) == 100 && buf_byte(obuf, pos + 9) == 47) ? 1 : 0 in
    let na = is_dep == 1 ? (
      let pbuf = m + 7018400 in
      let plen = llen - 6 in
      let cp = plen < 255 ? plen : 255 in
      let _cm = gdcc18_mem_copy(pbuf, obuf + pos + 6, cp) in
      let _z = buf_set_byte(pbuf, cp, 0) in
      let _ad = bnd_add_mod(m, pbuf + ((_cm + _z) & 0)) in
      1 + (_ad & 0)
    ) : 0 in
    let nxt = nl < olen ? nl + 1 : olen in
    nxt | ((added + na) << 16)
  );

/// Retries deterministic compile with auto-resolved dependencies.
effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, pipe2, dup2, exit_group, readlink) fn v2_retry_with_autodep(m:int, srcp:int, lbin:int, av:int) -> int =
  let obuf = m + 7014256 in
  let olen = v2_run_dep_resolver(m, srcp, obuf) in
  olen <= 0 ? -1 : (
    let n_before = rd_u64_le(m + 6320000, 0) in
    let pst = iterate(v2_parse_autodep_step, 64, 0, m, obuf, olen) in
    let added = (pst >> 16) & 65535 in
    let _sc = added > 0 ? iterate(bnd_scan_all_step, 64, 0, m) : 0 in
    let ntot = rd_u64_le(m + 6320000, 0) + (_sc & 0) in
    (added == 0 || ntot <= n_before || rd_u64_le(o_bnd_import_error(m+(_sc&0)),0)!=0) ? -1 : (
      let _clm = iterate(v2_clear_emit_step, ntot, 0, m, ntot) in
      let bp = m + 6353408 in
      let out_fd = sys_openat(-100, bp, 131649, 420) in
      out_fd < 0 ? -1 : (
        let _zb = sm_reset(m)+wr_u64_le(gdcc_o_bpos(m), 0, 0) in
        let emitted=bnd_emit_root_last(m+((_clm+_zb)&0),out_fd,ntot) in
        let _cl=sys_close(out_fd+(emitted&0)) in
        (emitted<0||_cl!=0) ? -1 : (
          let guard=rd_u64_le(m+7021416,0)==1?bnd_write_entry_ordinal(m):0 in
          let mb = m + 7018800 in
          let mp0 = v2_lit_autodep_msg(mb) in
          let mp1 = gdcc18_sbuf_u64(mb, mp0, ntot - n_before, gdcc18_o_tmp(m)) in
          let mp2 = mp1 + v2_lit_autodep_suf(mb + mp1) in
          let _wm = gdcc18_write_all(2, mb, mp2) in
          let _zs = wr_u64_le(gdcc18_o_wst(m) + 32, 0, 0) in
          run_child_wait_err(m, lbin, av + ((_clm + _zb + emitted + _cl + guard + _wm + _zs) & 0), o_ep(m))
        )
      )
    )
  );


// ---- Resolve bootstrap/stages relative to /proc/self/exe (fallback to CWD) ----
/// Writes literal "/proc/self/exe" (14 bytes) into buffer b.
effect(mmap) fn lit_proc_self_exe(b:int) -> int = 14 + ((wr_u64_le(b, 0, 7310238724270485551) + wr_u64_le(b, 8, 111567768086124)) & 0);

/// Writes literal "/stages" (7 bytes) into buffer b.
effect(mmap) fn lit_slash_stages(b:int) -> int = 7 + (wr_u64_le(b, 0, 32481117012783919) & 0);

/// Writes literal "/stages/gs_launcher_p2.elf" (26 bytes) into buffer b.
effect(mmap) fn lit_slash_stages_launcher(b:int) -> int = 26 + ((wr_u64_le(b, 0, 3419188036795396911) + wr_u64_le(b, 8, 7164793118483510119) + wr_u64_le(b, 16, 7290820304978470248) + wr_u64_le(b, 24, 26220)) & 0);

/// Iterate step finding the last '/' byte offset in a path string.
effect(mmap) fn gdcc18_find_last_slash_step(last:int, i:int, buf:int, n:int) -> int = i >= n ? last : (buf_byte(buf, i) == 47 ? i : last);

/// Resolves bootstrap stages directory relative to self executable.
effect(mmap, readlink) fn resolve_self_stages_dir(m:int, dst:int) -> int =
  let p = m + 7020000 in
  let exe = m + 7020032 in
  let _lp = lit_proc_self_exe(p) in
  let rl = sys_readlink(p + (_lp & 0), exe, 511) in
  rl <= 0 ? lit_def_stages(dst) : (
    let _z = buf_set_byte(exe, rl, 0) in
    let ls = iterate(gdcc18_find_last_slash_step, rl, -1, exe + (_z & 0), rl) in
    ls <= 0 ? lit_def_stages(dst) : (
      let _cp = gdcc18_mem_copy(dst, exe, ls) in
      let sl = lit_slash_stages(dst + ls + (_cp & 0)) in
      ls + sl + 1
    )
  );

/// Resolves bootstrap launcher ELF path relative to self executable.
effect(mmap, readlink) fn resolve_self_launcher_path(m:int, dst:int) -> int =
  let p = m + 7020000 in
  let exe = m + 7020032 in
  let _lp = lit_proc_self_exe(p) in
  let rl = sys_readlink(p + (_lp & 0), exe, 511) in
  rl <= 0 ? lit_launcher(dst) : (
    let _z = buf_set_byte(exe, rl, 0) in
    let ls = iterate(gdcc18_find_last_slash_step, rl, -1, exe + (_z & 0), rl) in
    ls <= 0 ? lit_launcher(dst) : (
      let _cp = gdcc18_mem_copy(dst, exe, ls) in
      let sl = lit_slash_stages_launcher(dst + ls + (_cp & 0)) in
      ls + sl + 1
    )
  );

/// CLI subcommand performing deterministic two-pass compilation.
effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, pipe2, dup2, unlinkat, rename, readlink, getpid, exit_group) fn cmd_det_compile(m:int, argc:int) -> int =
  argc < 4 ? (2 + (gdcc18_write_all(2, gdcc18_o_out(m), lit_usage_det(gdcc18_o_out(m)) - 1) & 0)) :
  let lbin = o_lbin(m) in
  let _lb = resolve_self_launcher_path(m, lbin) in
  let defg = o_work(m) in
  let _dg = resolve_self_stages_dir(m, defg) in
  let _env = set_gen_env(m, defg + (_dg & 0)) + set_nocache_env(m) in
  let p1 = o_p1(m) in
  let _p1 = lit_suf_d1(p1 + cstr_cat_into(p1, 0, cli_argv_ptr(3), 512)) in
  let p2 = o_p2(m) in
  let _p2 = lit_suf_d2(p2 + cstr_cat_into(p2, 0, cli_argv_ptr(3), 512)) in
  let use_bnd = bnd_prepare(m, cli_argv_ptr(2), 4, argc) in
  let src_eff = use_bnd == 1 ? (m + 6353408) : cli_argv_ptr(2) in
  let flg_d = gdcc18_o_tmp(m) + 1024 in
  let _lf_d = buf_set_byte(flg_d, 0, 45) + buf_set_byte(flg_d, 1, 45) + buf_set_byte(flg_d, 2, 100) + buf_set_byte(flg_d, 3, 101) + buf_set_byte(flg_d, 4, 112) + buf_set_byte(flg_d, 5, 0) in
  let av = o_av(m) in
  let _a = (wr_u64_le(av, 0, lbin + (_lb & 0)) + wr_u64_le(av, 8, src_eff) + wr_u64_le(av, 16, p1 + (_p1 & 0)) + _env + _lf_d) & 0 in
  let raw_next = argc > 4 ? ((iterate(copy_nodep_step, argc - 4, 4 | (3 << 16), m, 4, argc) >> 16) & 65535) : 3 in
  let auto_idx = bnd_append_auto_cli(m, av, raw_next, use_bnd) in
  let next_idx = bnd_append_entry_guard(m,av,auto_idx,use_bnd) in
  let _an = wr_u64_le(av, next_idx * 8, 0) in
  let _zs = wr_u64_le(gdcc18_o_wst(m) + 32, 0, 0) in
  let rc1_0 = (use_bnd < 0 || rd_u64_le(m + 6489136, 0) != 0) ? -1 : run_child_wait_err(m, lbin, av + (_a + ((_an + _zs) & 0)), o_ep(m)) in
  let rc1 = (rc1_0 != 0 && use_bnd == 1 && rd_u64_le(m + 6489136, 0) == 0 && rd_u64_le(gdcc18_o_wst(m) + 32, 0) == 1) ?
    (let r_ad = v2_retry_with_autodep(m, cli_argv_ptr(2), lbin, av) in r_ad >= 0 ? r_ad : rc1_0) : rc1_0 in
  let _a2 = wr_u64_le(av, 16, p2 + (_p2 & 0)) in
  let rc2 = (use_bnd >= 0 && rc1 == 0) ? run_child_wait(m, lbin, av + (_a2 & 0), o_ep(m)) : -1 in
  let _ub = use_bnd != 0 ? sys_unlinkat(-100, m + 6353408, 0) : 0 in
  (rc1 != 0 || rc2 != 0) ?
    (let _dg_e = v2_diag_dc_fail(m, use_bnd, rc1, rc2, cli_argv_ptr(2)) in
     emit_det_compile_json(m, 0, 0, 0, 0, o_h1(m)) + ((_dg_e + sys_unlinkat(-100, p1, 0) + sys_unlinkat(-100, p2, 0)) & 0)) :
  let sz1 = read_file_and_hash(m, p1) in
  let _c1 = sz1 > 0 ? gdcc18_mem_copy(o_h1(m), o_s256(m) + 240, 64) : 0 in
  let z1 = sz1 > 0 ? verify_elf64_zero_libc(gdcc18_o_fbuf(m), sz1) : 0 in
  let sz2 = read_file_to_buf(m, p2, gdcc_o_bbuf(m)) in
  let det = (sz1 > 0 && sz1 == sz2 && gdcc_mem_eq_u64(gdcc18_o_fbuf(m), gdcc_o_bbuf(m), sz1) == 1) ? 1 : 0 in
  let _c2 = 0 in
  let z2 = det == 1 ? z1 : (sz2 > 0 ? verify_elf64_zero_libc(gdcc_o_bbuf(m), sz2) : 0) in
  let zok = (z1 == 1 && z2 == 1) ? 1 : 0 in
  let ok = (det == 1 && zok == 1) ? 1 : 0 in
  let _u2 = sys_unlinkat(-100, p2, 0) + (_ub & 0) in
  let _fin = ok == 1 ? sys_rename(p1, cli_argv_ptr(3)) : sys_unlinkat(-100, p1, 0) in
  emit_det_compile_json(m, ok, sz1 > 0 ? sz1 : 0, det, zok, o_h1(m)) + ((_c1 + _c2 + _u2 + _fin) & 0);

/// Writes literal "--fixed-point" (14 bytes) into buffer b.
effect(mmap) fn lit_cmd_fp(b:int) -> int = 14 + ((wr_u64_le(b, 0, 3270850797216607533) + wr_u64_le(b, 8, 500068609904)) & 0);

/// Writes literal "--list-deps" (12 bytes) into buffer b.
effect(mmap) fn lit_cmd_ld(b:int) -> int = 12 + ((wr_u64_le(b, 0, 7218553816783531309) + wr_u64_le(b, 8, 7565413)) & 0);

/// Writes literal "Usage: gs_driver_core_cli --list-deps <src.gs>\n" into buffer b.
effect(mmap) fn gdcc18_lit_usage_ld(b:int) -> int =
  48 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 7810191068106810207) + wr_u64_le(b, 24, 8391166444056682601) + wr_u64_le(b, 32, 8303547493143372845) + wr_u64_le(b, 40, 2883415140361074)) & 0);


/// Returns arena offset for o_pids (m + 6311024).
fn o_pids(m:int) -> int = m + 6311024;
/// Returns arena offset for o_sarg (m + 6311552 + idx * 512).
fn o_sarg(m:int, idx:int) -> int = m + 6311552 + idx * 512;

/// Spawns child process asynchronously via fork/execve without waiting.
effect(fork, execve, exit_group, mmap) fn spawn_child_async(path:int, av:int, ep:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? -1 :
  pid == 0 ? (let _ex = sys_execve(path, av, ep) in sys_exit(127 + (_ex & 0))) :
  pid;

/// Iterate step spawning one bootstrap stage compilation child.
effect(mmap, openat, read, write, close, fstat, fork, execve, unlinkat, exit_group) fn spawn_stage_step(ok_acc:int, idx:int, m:int, in_gen:int, out_gen:int) -> int =
  let lbin = o_lbin(m) in
  let _lb = lit_launcher(lbin) in
  let _env = set_gen_env(m, in_gen) in
  let srcp = o_sarg(m, idx) in
  let _sp = load_stage_src_name(srcp, idx) in
  let tmpn = gdcc18_o_tmp(m) in
  let _bn = load_stage_bin_name(tmpn, idx) in
  let outp = o_sarg(m, idx + 5) in
  let _op = join_slash(outp, out_gen, tmpn + (_bn & 0)) in
  let _rm = sys_unlinkat(-100, outp + (_op & 0), 0) in
  let av = o_av(m) in
  let _k = (wr_u64_le(av, 0, lbin + (_lb & 0)) + wr_u64_le(av, 8, srcp + (_sp & 0)) + wr_u64_le(av, 16, outp)
    + wr_u64_le(av, 24, o_fb(m, 0) + (lit_opt_ord(o_fb(m, 0)) & 0))
    + wr_u64_le(av, 32, o_fb(m, 1) + (lit_val_m1(o_fb(m, 1)) & 0))
    + wr_u64_le(av, 40, o_fb(m, 2) + (lit_opt_reg(o_fb(m, 2)) & 0))
    + wr_u64_le(av, 48, o_fb(m, 3) + (lit_val_2(o_fb(m, 3)) & 0))
    + wr_u64_le(av, 56, o_fb(m, 4) + (lit_opt_sca(o_fb(m, 4)) & 0))
    + wr_u64_le(av, 64, o_fb(m, 5) + ((idx == 0 ? lit_val_2(o_fb(m, 5)) : (idx == 1 ? lit_val_8(o_fb(m, 5)) : lit_val_0(o_fb(m, 5)))) & 0))
    + wr_u64_le(av, 72, o_fb(m, 6) + (lit_opt_geo(o_fb(m, 6)) & 0))
    + wr_u64_le(av, 80, o_fb(m, 7) + ((idx == 0 ? lit_geo_12(o_fb(m, 7)) : ((idx == 1 || idx == 3) ? lit_geo_4(o_fb(m, 7)) : (idx == 2 ? lit_geo_3(o_fb(m, 7)) : lit_geo_5(o_fb(m, 7))))) & 0))
    + wr_u64_le(av, 88, o_fb(m, 8) + (lit_opt_rr(o_fb(m, 8)) & 0))
    + wr_u64_le(av, 96, o_fb(m, 9) + (lit_opt_zo(o_fb(m, 9)) & 0))
    + wr_u64_le(av, 104, 0) + _env + _rm) & 0 in
  let pid = spawn_child_async(lbin, av + _k, o_ep(m)) in
  let _wp = wr_u64_le(o_pids(m), idx * 8, pid) in
  (ok_acc == 1 && pid > 0) ? 1 + (_wp & 0) : 0 + (_wp & 0);

/// Iterate step waiting for one asynchronous stage build child.
effect(mmap, wait4) fn wait_stage_step(ok_acc:int, idx:int, m:int) -> int =
  let pid = rd_u64_le(o_pids(m), idx * 8) in
  pid <= 0 ? 0 :
  let _z = wr_u64_le(gdcc18_o_wst(m), 0, 0) in
  let w = sys_wait4(pid, gdcc18_o_wst(m) + (_z & 0), 0, 0) in
  w < 0 ? 0 :
  let st = rd_u64_le(gdcc18_o_wst(m), 0) & 65535 in
  ((st & 127) == 0 && ((st >> 8) & 255) == 0 && ok_acc == 1) ? 1 : 0;

/// Builds a full S1-S5 bootstrap generation sequentially in gdir.
effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, mkdirat, exit_group) fn build_gen_seq(m:int, in_gen:int, out_gen:int) -> int =
  let mk = sys_mkdirat(-100, out_gen, 448) in
  (mk < 0 && mk != -17) ? 0 :
  let an = gdcc18_o_tmp(m) in
  let _an = lit_atlas_name(an) in
  let _j1 = join_slash(o_p1(m), in_gen, an + (_an & 0)) in
  let _j2 = join_slash(o_p2(m), out_gen, an + (_an & 0)) in
  copy_file_nofollow(m, o_p1(m) + (_j1 & 0), o_p2(m) + (_j2 & 0)) < 0 ? 0 :
  let sp_ok = iterate(spawn_stage_step, 5, 1, m, in_gen, out_gen) in
  let wt_ok = iterate(wait_stage_step, 5, sp_ok, m) in
  wt_ok;

/// Checks if buffer slice at pos starts with an import statement.
effect(mmap) fn ld_match_import(fb:int, pos:int) -> int =
  (buf_byte(fb, pos) == 105 && buf_byte(fb, pos + 1) == 109 && buf_byte(fb, pos + 2) == 112 &&
   buf_byte(fb, pos + 3) == 111 && buf_byte(fb, pos + 4) == 114 && buf_byte(fb, pos + 5) == 116 &&
   buf_byte(fb, pos + 6) == 32) ? 1 : 0;

/// Iterate step finding next newline offset during list-deps scan.
effect(mmap) fn ld_find_nl_step(st:int, idx:int, fb:int, sz:int) -> int =
  (st & 1) == 1 ? st :
  let pos = st >> 1 in
  (pos + idx >= sz || buf_byte(fb, pos + idx) == 10) ? (1 | ((pos + idx) << 1)) : st;

/// Iterate step scanning source file and printing discovered imports.
effect(mmap, write) fn ld_scan_step(pos:int, _i:int, fb:int, sz:int) -> int =
  pos >= sz ? sz :
  let nl = gdcc_find_nl0(fb, pos, sz) in
  let _w = ((nl - pos) >= 8 && ld_match_import(fb, pos) == 1) ? gdcc18_write_all(1, fb + pos, nl - pos + (nl < sz ? 1 : 0)) : 0 in
  (nl < sz ? nl + 1 : sz) + (_w & 0);

/// CLI subcommand printing transitive imports for a source file.
effect(mmap, openat, read, write, close, fstat) fn gdcc18_cmd_list_deps(m:int, argc:int) -> int =
  argc < 3 ? (2 + (gdcc18_write_all(2, gdcc18_o_out(m), gdcc18_lit_usage_ld(gdcc18_o_out(m)) - 1) & 0)) :
  let sz = read_file_and_hash(m, cli_argv_ptr(2)) in
  sz < 0 ? 1 :
  let _e = iterate(ld_scan_step, 8192, 0, gdcc18_o_fbuf(m), sz) in
  0 + (_e & 0);


/// Iterate step comparing SHA-256 digests of two bootstrap generations.
effect(mmap, openat, read, write, close, fstat) fn verify_boot_step(ok_acc:int, idx:int, m:int, gen1:int, gen2:int) -> int =
  ok_acc == 0 ? 0 :
  let bn = gdcc18_o_tmp(m) in
  let _bn = load_stage_bin_name(bn, idx) in
  let _j1 = join_slash(o_g1p(m), gen1, bn + (_bn & 0)) in
  let _j2 = join_slash(o_g2p(m), gen2, bn + (_bn & 0)) in
  let sz1 = read_file_and_hash(m, o_g1p(m) + (_j1 & 0)) in
  let _c1 = sz1 > 0 ? gdcc18_mem_copy(o_h1(m), o_s256(m) + 240, 64) : 0 in
  let sz2 = read_file_and_hash(m, o_g2p(m) + (_j2 & 0)) in
  let _c2 = sz2 > 0 ? gdcc18_mem_copy(o_h2(m), o_s256(m) + 240, 64) : 0 in
  let z2 = sz2 > 0 ? verify_elf64_zero_libc(gdcc18_o_fbuf(m), sz2) : 0 in
  let eq = (sz1 > 0 && sz1 == sz2 && z2 == 1 && mem_eq_n(o_h1(m), o_h2(m), 64) == 1) ? 1 : 0 in
  let b = gdcc18_o_out(m) in
  eq == 0 ?
    (let l2 = gdcc18_sbuf_byte(b, cstr_cat_into(b, lit_fp_mismatch(b) - 1, bn, 128), 10) in
     0 + ((_c1 + _c2 + gdcc18_write_all(2, b, l2)) & 0)) :
  (let l1 = cstr_cat_into(b, lit_fp_ok(b) - 1, bn, 128) in
   let l3 = gdcc18_sbuf_u64(b, gdcc18_sbuf_byte(b, l1, 32), sz2, o_p1(m)) in
   let l4 = l3 + lit_fp_mid(b + l3) - 1 in
   let l6 = gdcc18_sbuf_byte(b, gdcc18_sbuf_raw(b, l4, o_h2(m), 64), 10) in
   1 + ((_c1 + _c2 + gdcc18_write_all(1, b, l6)) & 0));

/// Iterate step unlinking one temporary stage artifact file.
effect(mmap, unlinkat) fn cleanup_gen_step(_s:int, idx:int, m:int, gdir:int) -> int =
  let bn = gdcc18_o_tmp(m) in
  let _j = join_slash(o_p1(m), gdir, bn + (load_stage_bin_name(bn, idx) & 0)) in
  sys_unlinkat(-100, o_p1(m) + (_j & 0), 0) & 0;

/// Removes temporary bootstrap generation files from gdir.
effect(mmap, unlinkat) fn cleanup_gen_dir(m:int, gdir:int) -> int =
  let _r = iterate(cleanup_gen_step, 5, 0, m, gdir) in
  let an = gdcc18_o_tmp(m) in
  let _j = join_slash(o_p1(m), gdir, an + (lit_atlas_name(an) & 0)) in
  (_r + sys_unlinkat(-100, o_p1(m) + (_j & 0), 0) + sys_unlinkat(-100, gdir, 512)) & 0;

/// Writes literal "{\"mode\":\"fixed-point\",\"status\":\"" (32 bytes) into buffer b.
effect(mmap) fn fpj_lit_hdr1(b:int) -> int = 32 + ((wr_u64_le(b, 0, 4189022085448540795) + wr_u64_le(b, 8, 8083227293174556194) + wr_u64_le(b, 16, 8296241990063778159) + wr_u64_le(b, 24, 2466321625225912692)) & 0);

/// Writes literal "\",\"stages_ok\":" (14 bytes) into buffer b.
effect(mmap) fn fpj_lit_hdr2(b:int) -> int = 14 + ((wr_u64_le(b, 0, 7306916073207639074) + buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 107) + buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58)) & 0);

/// Writes literal ",\"stages_expected\":5,\"zero_libc\":" (33 bytes) into buffer b.
effect(mmap) fn fpj_lit_hdr3(b:int) -> int = 33 + ((wr_u64_le(b, 0, 8315165955272679980) + wr_u64_le(b, 8, 7310577382458942815) + wr_u64_le(b, 16, 7312194518256329316) + wr_u64_le(b, 24, 2477932424913186674) + buf_set_byte(b, 32, 58)) & 0);

/// Writes literal ",\"error\":\"E_BOOTSTRAP_FAIL\"" (27 bytes) into buffer b.
effect(mmap) fn fpj_lit_hdr_err(b:int) -> int = 27 + ((wr_u64_le(b, 0, 2482168881970749996) + wr_u64_le(b, 8, 6075161568830890554) + wr_u64_le(b, 16, 4703551659132998739) + buf_set_byte(b, 24, 73) + buf_set_byte(b, 25, 76) + buf_set_byte(b, 26, 34)) & 0);

/// Writes literal ",\"stages\":[" (11 bytes) into buffer b.
effect(mmap) fn fpj_lit_hdr4(b:int) -> int = 11 + ((wr_u64_le(b, 0, 8315165955272679980) + buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 91)) & 0);

/// Writes literal "{\"name\":\"" (9 bytes) into buffer b.
effect(mmap) fn fpj_lit_s1(b:int) -> int = 9 + ((wr_u64_le(b, 0, 4189022123868430971) + buf_set_byte(b, 8, 34)) & 0);

/// Writes literal "\",\"bytes\":" (10 bytes) into buffer b.
effect(mmap) fn fpj_lit_s2(b:int) -> int = 10 + ((wr_u64_le(b, 0, 8315180351695760418) + buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58)) & 0);

/// Writes literal ",\"sha256\":\"" (11 bytes) into buffer b.
effect(mmap) fn fpj_lit_s3(b:int) -> int = 11 + ((wr_u64_le(b, 0, 3906083645759365676) + buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 34)) & 0);

/// Writes literal "\",\"match\":" (10 bytes) into buffer b.
effect(mmap) fn fpj_lit_s4(b:int) -> int = 10 + ((wr_u64_le(b, 0, 7521983764430466082) + buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58)) & 0);

/// Writes literal ",\"zero_libc\":" (13 bytes) into buffer b.
effect(mmap) fn fpj_lit_s5(b:int) -> int = 13 + ((wr_u64_le(b, 0, 7809082816003187244) + buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 98) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 34) + buf_set_byte(b, 12, 58)) & 0);

/// Appends JSON boolean literal 'true' or 'false' at b+pos without forward refs.
effect(mmap) fn fpj_sbuf_bool(b:int, pos:int, v:int) -> int =
  v == 1 ?
    (pos + 4 + ((buf_set_byte(b, pos, 116) + buf_set_byte(b, pos + 1, 114) + buf_set_byte(b, pos + 2, 117) + buf_set_byte(b, pos + 3, 101)) & 0)) :
    (pos + 5 + ((buf_set_byte(b, pos, 102) + buf_set_byte(b, pos + 1, 97) + buf_set_byte(b, pos + 2, 108) + buf_set_byte(b, pos + 3, 115) + buf_set_byte(b, pos + 4, 101)) & 0));

/// Iterate step verifying one bootstrap stage and appending JSON entry into o_out+1024.
effect(mmap, openat, read, close, fstat) fn verify_boot_json_step(st:int, idx:int, m:int, gen1:int, gen2:int) -> int =
  let ok_cnt = st & 255 in
  let z_cnt = (st >> 8) & 255 in
  let pos = st >> 16 in
  let bn = gdcc18_o_tmp(m) in
  let _bn = load_stage_bin_name(bn, idx) in
  let _j1 = join_slash(o_g1p(m), gen1, bn + (_bn & 0)) in
  let _j2 = join_slash(o_g2p(m), gen2, bn + (_bn & 0)) in
  let sz1 = read_file_and_hash(m, o_g1p(m) + (_j1 & 0)) in
  let _c1 = sz1 > 0 ? gdcc18_mem_copy(o_h1(m), o_s256(m) + 240, 64) : 0 in
  let sz2 = read_file_and_hash(m, o_g2p(m) + (_j2 & 0)) in
  let _c2 = sz2 > 0 ? gdcc18_mem_copy(o_h2(m), o_s256(m) + 240, 64) : 0 in
  let z2 = sz2 > 0 ? verify_elf64_zero_libc(gdcc18_o_fbuf(m), sz2) : 0 in
  let eq = (sz1 > 0 && sz1 == sz2 && z2 == 1 && mem_eq_n(o_h1(m), o_h2(m), 64) == 1) ? 1 : 0 in
  let jb = gdcc18_o_out(m) + 1024 in
  let p0 = idx > 0 ? gdcc18_sbuf_byte(jb, pos, 44) : pos in
  let p1 = p0 + fpj_lit_s1(jb + p0) in
  let p2 = cstr_cat_into(jb, p1, bn, 128) in
  let p3 = p2 + fpj_lit_s2(jb + p2) in
  let p4 = gdcc18_sbuf_u64(jb, p3, sz2 > 0 ? sz2 : 0, o_p1(m)) in
  let p5 = p4 + fpj_lit_s3(jb + p4) in
  let p6 = sz2 > 0 ? gdcc18_sbuf_raw(jb, p5, o_h2(m), 64) : p5 in
  let p7 = p6 + fpj_lit_s4(jb + p6) in
  let p8 = fpj_sbuf_bool(jb, p7, eq) in
  let p9 = p8 + fpj_lit_s5(jb + p8) in
  let p10 = fpj_sbuf_bool(jb, p9, z2) in
  let p11 = gdcc18_sbuf_byte(jb, p10, 125) in
  let _dep = (_c1 + _c2) & 0 in
  (ok_cnt + eq) | ((z_cnt + z2) << 8) | ((p11 + _dep) << 16);

/// Emits fixed-point bootstrap summary JSON line to stdout and returns 0 on PASS, 1 on FAIL.
effect(mmap, write) fn fpj_emit_json(m:int, ok:int, ok_cnt:int, z_all:int, has_err:int, arr_len:int) -> int =
  let b = gdcc18_o_out(m) in
  let jb = b + 1024 in
  let p0 = fpj_lit_hdr1(b) in
  let p1 = p0 + (ok == 1 ? lit_pass(b + p0) : lit_fail(b + p0)) in
  let p2 = p1 + fpj_lit_hdr2(b + p1) in
  let p3 = gdcc18_sbuf_u64(b, p2, ok_cnt, gdcc18_o_tmp(m)) in
  let p4 = p3 + fpj_lit_hdr3(b + p3) in
  let p5 = fpj_sbuf_bool(b, p4, z_all) in
  let p6 = has_err == 1 ? (p5 + fpj_lit_hdr_err(b + p5)) : p5 in
  let p7 = p6 + fpj_lit_hdr4(b + p6) in
  let _cp = arr_len > 0 ? gdcc18_mem_copy(b + p7, jb, arr_len) : 0 in
  let p8 = p7 + arr_len + (_cp & 0) in
  let p9 = gdcc18_sbuf_byte(b, gdcc18_sbuf_byte(b, gdcc18_sbuf_byte(b, p8, 93), 125), 10) in
  let _w = gdcc18_write_all(1, b, p9) in
  (ok == 1 ? 0 : 1) + (_w & 0);

/// CLI subcommand executing fixed-point S1-S5 self-bootstrap.
effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, mkdirat, getpid, exit_group) fn gdcc18_cmd_bootstrap(m:int, argc:int) -> int =
  let jm = v2_has_json_flag(argc, 2) in
  let sdir = o_sdir(m) in
  let _sd = (argc >= 3 && buf_byte(cli_argv_ptr(2), 0) != 45) ? cstr_cat_into(sdir, 0, cli_argv_ptr(2), 512) :
    (argc >= 4 && buf_byte(cli_argv_ptr(3), 0) != 45) ? cstr_cat_into(sdir, 0, cli_argv_ptr(3), 512) :
    (lit_def_stages(sdir) - 1) in
  let work = o_work(m) in
  let _wp1 = gdcc18_sbuf_u64(work, lit_boot_pfx(work) - 1, sys_getpid(), gdcc18_o_tmp(m)) in
  let _wpz = buf_set_byte(work, _wp1, 0) in
  let _mw = sys_mkdirat(-100, work + (_wpz & 0), 448) in
  (_mw < 0 && _mw != -17) ? 1 :
  let g1 = o_dir1(m) in
  let g2 = o_dir2(m) in
  let _jg1 = join_slash(g1, work, gdcc18_o_tmp(m) + (lit_gen1_name(gdcc18_o_tmp(m)) & 0)) in
  let _jg2 = join_slash(g2, work, gdcc18_o_tmp(m) + (lit_gen2_name(gdcc18_o_tmp(m)) & 0)) in
  let ok1 = build_gen_seq(m, sdir + (_sd & 0), g1 + (_jg1 & 0)) in
  let ok2 = ok1 == 1 ? build_gen_seq(m, g1, g2 + (_jg2 & 0)) : 0 in
  jm == 1 ?
    (ok2 == 1 ?
      (let st = iterate(verify_boot_json_step, 5, 0, m, g1, g2) in
       let ok_cnt = st & 255 in
       let z_cnt = (st >> 8) & 255 in
       let arr_len = st >> 16 in
       let ok = (ok_cnt == 5 && z_cnt == 5) ? 1 : 0 in
       let _cl = (cleanup_gen_dir(m, g2) + cleanup_gen_dir(m, g1) + sys_unlinkat(-100, work, 512)) & 0 in
       fpj_emit_json(m, ok, ok_cnt, z_cnt == 5 ? 1 : 0, 0, arr_len) + _cl) :
      (let _cl = (cleanup_gen_dir(m, g2) + cleanup_gen_dir(m, g1) + sys_unlinkat(-100, work, 512)) & 0 in
       fpj_emit_json(m, 0, 0, 0, 1, 0) + _cl)) :
  (let okv = ok2 == 1 ? iterate(verify_boot_step, 5, 1, m, g1, g2) :
     (0 + (gdcc18_write_all(2, gdcc18_o_out(m), lit_boot_fail(gdcc18_o_out(m)) - 1) & 0)) in
   let _cl = (cleanup_gen_dir(m, g2) + cleanup_gen_dir(m, g1) + sys_unlinkat(-100, work, 512)) & 0 in
   okv == 1 ? (0 + ((_cl + gdcc18_write_all(1, gdcc18_o_out(m), lit_boot_done(gdcc18_o_out(m)) - 1)) & 0)) : (1 + _cl));

// ---- main ----
// Stage 2.2: --diag=json flag, i64 idiv/mod guards, 7+ arg frame offsets, multiline 64-arg sig check.
/// Writes literal "--diag=json" (11 bytes) into buffer b.
effect(mmap) fn lit_cmd_diag_json(b:int) -> int = 11 + ((wr_u64_le(b, 0, 7655388609677372717) + wr_u64_le(b, 3, 7957705966720868713)) & 0);

/// Writes literal "--diag-json" (11 bytes) into buffer b.
effect(mmap) fn lit_cmd_diag_json_dash(b:int) -> int = 11 + ((wr_u64_le(b, 0, 7650885010050002221) + wr_u64_le(b, 3, 7957705966452433257)) & 0);

/// Returns 1 if CLI argument equals '--json', else 0.
effect(mmap) fn dcli_is_diag_json(ptr:int, tmp:int) -> int =
  gdcc18_cstr_eq(ptr, tmp + (lit_cmd_diag_json(tmp) & 0)) == 1 ? 1 :
  gdcc18_cstr_eq(ptr, tmp + (lit_cmd_diag_json_dash(tmp) & 0));

/// Returns signed 64-bit minimum integer constant (INT64_MIN).
fn dcli_i64_min() -> int = 0 - 9223372036854775807 - 1;
/// Performs signed division guarding against division by zero and INT64_MIN/-1.
fn dcli_idiv_safe(a:int, b:int) -> int =
  b == 0 ? 9001 : (a == dcli_i64_min() && b == (0 - 1)) ? 9002 : (a / b);
/// Performs signed modulo guarding against division by zero and INT64_MIN%-1.
fn dcli_mod_safe(a:int, b:int) -> int =
  b == 0 ? 9001 : (a == dcli_i64_min() && b == (0 - 1)) ? 9002 : (a - (a / b) * b);
/// Computes 16-byte-aligned stack guard frame size for arity.
fn dcli_guard_frame(arity:int) -> int = arity <= 0 ? 0 : (((arity + 1) / 2) * 16);
/// Computes stack byte offset for argument i given total arity.
fn dcli_arg_stack_offset(arity:int, i:int) -> int =
  i < 6 ? 8 * i : dcli_guard_frame(arity) + 8 + 8 * (i - 6);
/// Returns 1 if a multiline function signature header is valid.
fn dcli_fn_sig_valid_multiline(has_arrow:int, has_eq:int, param_count:int) -> int =
  (has_arrow == 1 && has_eq == 1 && param_count >= 0 && param_count <= 64) ? 1 : 0;

/// Writes literal "--help" (7 bytes) into buffer b.
effect(mmap) fn lit_cmd_help(b:int) -> int = 7 + ((buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 101) + buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 0)) & 0);

/// Writes literal "-h" (3 bytes) into buffer b.
effect(mmap) fn lit_cmd_h(b:int) -> int = 3 + ((buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 0)) & 0);

/// Writes literal "--version" (10 bytes) into buffer b.
effect(mmap) fn lit_cmd_version(b:int) -> int = 10 + ((wr_u64_le(b, 0, 8028074745930329389) + buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 0)) & 0);

/// Writes literal "--compile" (10 bytes) into buffer b.
effect(mmap) fn lit_cmd_compile(b:int) -> int = 10 + ((wr_u64_le(b, 0, 7811898643973352749) + buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 0)) & 0);

/// Writes literal "build" (6 bytes) into buffer b.
effect(mmap) fn lit_cmd_build(b:int) -> int = 6 + ((buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108) + buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 0)) & 0);

/// Writes literal "gs multicall pure-gs v26 (zero-libc driver-core-cli)\n" (53 bytes) into buffer b.
effect(mmap) fn lit_ver_str(b:int) -> int = 53 + ((wr_u64_le(b, 0, 7598817722878686055) + wr_u64_le(b, 8, 8247621577159237987) + wr_u64_le(b, 16, 3905313708630814053) + wr_u64_le(b, 24, 7795009067167655968) + wr_u64_le(b, 32, 8532476743395795561) + wr_u64_le(b, 40, 3271146527085392485) + buf_set_byte(b, 48, 99) + buf_set_byte(b, 49, 108) + buf_set_byte(b, 50, 105) + buf_set_byte(b, 51, 41) + buf_set_byte(b, 52, 10)) & 0);

/// Writes literal "bootstrap/gs-seed.x86_64.elf" (29 bytes) into buffer b.
effect(mmap) fn lit_seed_path(b:int) -> int = 29 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 7306372609525362544) + wr_u64_le(b, 16, 3762299225194901092) + buf_set_byte(b, 24, 46) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 108) + buf_set_byte(b, 27, 102) + buf_set_byte(b, 28, 0)) & 0);

/// Writes literal "run" (4 bytes) into buffer b.
effect(mmap) fn lit_cmd_run(b:int) -> int = 4 + ((buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 0)) & 0);

/// Writes literal "test" (5 bytes) into buffer b.
effect(mmap) fn lit_cmd_test(b:int) -> int = 5 + ((buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116) + buf_set_byte(b, 4, 0)) & 0);

/// Writes literal "/tmp/gs_rt_" (11 bytes) into buffer b.
effect(mmap) fn lit_rt_pre(b:int) -> int = 11 + ((wr_u64_le(b, 0, 6877954509372224559) + buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 95)) & 0);

/// Writes literal ".elf" (5 bytes) into buffer b.
effect(mmap) fn lit_rt_suf(b:int) -> int = 5 + ((buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102) + buf_set_byte(b, 4, 0)) & 0);

/// Writes literal "GS_DOCTOR=" (10 bytes) into buffer b.
effect(mmap) fn lit_doc_t1(b:int) -> int = 10 + ((wr_u64_le(b, 0, 5716267834768577351) + buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 61)) & 0);

/// Writes literal " mode=self-contained seed_ok=" (29 bytes) into buffer b.
effect(mmap) fn lit_doc_t2(b:int) -> int = 29 + ((wr_u64_le(b, 0, 7310254125838462240) + wr_u64_le(b, 8, 7022359143661790828) + wr_u64_le(b, 16, 7306372553439014505) + buf_set_byte(b, 24, 100) + buf_set_byte(b, 25, 95) + buf_set_byte(b, 26, 111) + buf_set_byte(b, 27, 107) + buf_set_byte(b, 28, 61)) & 0);

/// Writes literal " seed_bytes=" (12 bytes) into buffer b.
effect(mmap) fn lit_doc_t3(b:int) -> int = 12 + ((wr_u64_le(b, 0, 8746658311109440288) + buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 61)) & 0);

/// Writes literal " seed_sha256=" (13 bytes) into buffer b.
effect(mmap) fn lit_doc_t4(b:int) -> int = 13 + ((wr_u64_le(b, 0, 7526464287068746528) + buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 50) + buf_set_byte(b, 10, 53) + buf_set_byte(b, 11, 54) + buf_set_byte(b, 12, 61)) & 0);

/// Writes literal " launcher=bootstrap/stages/gs_launcher_p2.elf launcher_ok=" (58 bytes) into buffer b.
effect(mmap) fn lit_doc_t5(b:int) -> int = 58 + ((wr_u64_le(b, 0, 7307199721475501088) + wr_u64_le(b, 8, 8391178552680267122) + wr_u64_le(b, 16, 7449363296713466226) + wr_u64_le(b, 24, 7020090868420801381) + wr_u64_le(b, 32, 8097316434904051317) + wr_u64_le(b, 40, 7020021543441083954) + wr_u64_le(b, 48, 8025258840866123381) + buf_set_byte(b, 56, 107) + buf_set_byte(b, 57, 61)) & 0);

/// Writes literal " gen_dir=bootstrap/stages stages_ok=" (36 bytes) into buffer b.
effect(mmap) fn lit_doc_t6(b:int) -> int = 36 + ((wr_u64_le(b, 0, 8244230953915213600) + wr_u64_le(b, 8, 8247343761545191997) + wr_u64_le(b, 16, 7306916073208508513) + wr_u64_le(b, 24, 8315165955272679539) + buf_set_byte(b, 32, 95) + buf_set_byte(b, 33, 111) + buf_set_byte(b, 34, 107) + buf_set_byte(b, 35, 61)) & 0);

/// Writes literal "/5 supply_chain=" (16 bytes) into buffer b.
effect(mmap) fn lit_doc_t7(b:int) -> int = 16 + ((wr_u64_le(b, 0, 7813869003232785711) + wr_u64_le(b, 8, 4426591350835863417)) & 0);

/// Writes literal " elf_ok=" (8 bytes) into buffer b.
effect(mmap) fn lit_doc_t8(b:int) -> int = 8 + ((wr_u64_le(b, 0, 4425753514352600352)) & 0);

/// Writes literal "/7 total_bytes=" (15 bytes) into buffer b.
effect(mmap) fn lit_doc_t9(b:int) -> int = 15 + ((wr_u64_le(b, 0, 7809651250875610927) + buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 98) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 116) + buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 61)) & 0);

/// Writes literal " zero_libc=" (11 bytes) into buffer b.
effect(mmap) fn lit_doc_t10(b:int) -> int = 11 + ((wr_u64_le(b, 0, 7596551603732445728) + buf_set_byte(b, 8, 98) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 61)) & 0);

/// Writes literal "{\"status\":\"" (11 bytes) into buffer b.
effect(mmap) fn lit_doc_j1(b:int) -> int = 11 + ((wr_u64_le(b, 0, 8319683848551211643) + buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 34)) & 0);

/// Writes literal "\",\"mode\":\"self-contained\",\"seed_ok\":" (36 bytes) into buffer b.
effect(mmap) fn lit_doc_j2(b:int) -> int = 36 + ((wr_u64_le(b, 0, 2478497599672429602) + wr_u64_le(b, 8, 7146480799451390522) + wr_u64_le(b, 16, 7234309775326211695) + wr_u64_le(b, 24, 6873730417671941154) + buf_set_byte(b, 32, 111) + buf_set_byte(b, 33, 107) + buf_set_byte(b, 34, 34) + buf_set_byte(b, 35, 58)) & 0);

/// Writes literal ",\"seed_bytes\":" (14 bytes) into buffer b.
effect(mmap) fn lit_doc_j3(b:int) -> int = 14 + ((wr_u64_le(b, 0, 7088494725160968748) + buf_set_byte(b, 8, 121) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 115) + buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58)) & 0);

/// Writes literal ",\"seed_sha256\":\"" (16 bytes) into buffer b.
effect(mmap) fn lit_doc_j4(b:int) -> int = 16 + ((wr_u64_le(b, 0, 8313473823805743660) + wr_u64_le(b, 8, 2466321362154840424)) & 0);

/// Writes literal "\",\"launcher\":\"bootstrap/stages/gs_launcher_p2.elf\",\"launcher_ok\":" (65 bytes) into buffer b.
effect(mmap) fn lit_doc_j5(b:int) -> int = 65 + ((wr_u64_le(b, 0, 7164793118479494178) + wr_u64_le(b, 8, 8026015119009015144) + wr_u64_le(b, 16, 3418339261382095983) + wr_u64_le(b, 24, 7435288389175309427) + wr_u64_le(b, 32, 7521977253063581555) + wr_u64_le(b, 40, 7810699922912539237) + wr_u64_le(b, 48, 7959375033504899686) + wr_u64_le(b, 56, 2480198475529414755) + buf_set_byte(b, 64, 58)) & 0);

/// Writes literal ",\"gen_dir\":\"bootstrap/stages\",\"stages_ok\":" (42 bytes) into buffer b.
effect(mmap) fn lit_doc_j6(b:int) -> int = 42 + ((wr_u64_le(b, 0, 7594299799405797932) + wr_u64_le(b, 8, 8390047098086236786) + wr_u64_le(b, 16, 8391102690439099507) + wr_u64_le(b, 24, 8296241990046410593) + wr_u64_le(b, 32, 7741511233700323700) + buf_set_byte(b, 40, 34) + buf_set_byte(b, 41, 58)) & 0);

/// Writes literal ",\"stages_expected\":5,\"supply_chain\":\"" (37 bytes) into buffer b.
effect(mmap) fn lit_doc_j7(b:int) -> int = 37 + ((wr_u64_le(b, 0, 8315165955272679980) + wr_u64_le(b, 8, 7310577382458942815) + wr_u64_le(b, 16, 8463145698026201700) + wr_u64_le(b, 24, 7018969280967110768) + buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 110) + buf_set_byte(b, 34, 34) + buf_set_byte(b, 35, 58) + buf_set_byte(b, 36, 34)) & 0);

/// Writes literal "\",\"elf_ok\":" (11 bytes) into buffer b.
effect(mmap) fn lit_doc_j8(b:int) -> int = 11 + ((wr_u64_le(b, 0, 8025245676736752674) + buf_set_byte(b, 8, 107) + buf_set_byte(b, 9, 34) + buf_set_byte(b, 10, 58)) & 0);

/// Writes literal ",\"elf_expected\":7,\"total_bytes\":" (32 bytes) into buffer b.
effect(mmap) fn lit_doc_j9(b:int) -> int = 32 + ((wr_u64_le(b, 0, 8675445150708998700) + wr_u64_le(b, 8, 4189020990315128176) + wr_u64_le(b, 16, 7809651250875739191) + wr_u64_le(b, 24, 4189037482990985823)) & 0);

/// Writes literal ",\"cap_bytes\":1048576,\"headroom_bytes\":" (38 bytes) into buffer b.
effect(mmap) fn lit_doc_j10(b:int) -> int = 38 + ((wr_u64_le(b, 0, 8746658362581787180) + wr_u64_le(b, 8, 3760559814610216308) + wr_u64_le(b, 16, 7307127968692122936) + wr_u64_le(b, 24, 7088504663883015265) + buf_set_byte(b, 32, 121) + buf_set_byte(b, 33, 116) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 115) + buf_set_byte(b, 36, 34) + buf_set_byte(b, 37, 58)) & 0);

/// Writes literal ",\"zero_libc\":" (13 bytes) into buffer b.
effect(mmap) fn lit_doc_j11(b:int) -> int = 13 + ((wr_u64_le(b, 0, 7809082816003187244) + buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 98) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 34) + buf_set_byte(b, 12, 58)) & 0);

/// Writes literal "true" into buffer b.
effect(mmap) fn gdccw16_lit_true(b:int) -> int =
  4 + ((buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 117) + buf_set_byte(b, 3, 101)) & 0);

/// Writes literal "false" into buffer b.
effect(mmap) fn gdccw16_lit_false(b:int) -> int =
  5 + ((buf_set_byte(b, 0, 102) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 115) + buf_set_byte(b, 4, 101)) & 0);


/// Appends JSON boolean literal 'true' or 'false' to buffer b at pos.
effect(mmap, write) fn sbuf_bool(b:int, pos:int, v:int) -> int = pos + (v == 1 ? gdccw16_lit_true(b + pos) : gdccw16_lit_false(b + pos));

/// CLI subcommand checking toolchain health, stages, and ELF integrity.
effect(mmap, openat, read, write, close, fstat) fn cmd_doctor(m:int, json_mode:int) -> int =
  let spath = o_path(m) in
  let _sp = lit_seed_path(spath) in
  let ssz = read_file_and_hash(m, spath + (_sp & 0)) in
  let seed_ok = ssz > 0 ? verify_elf64_zero_libc(gdcc18_o_fbuf(m), ssz) : 0 in
  let _hs = ssz > 0 ? gdcc18_mem_copy(o_h1(m), o_s256(m) + 240, 64) : 0 in
  let lpath = o_path(m) in
  let _lp = lit_launcher(lpath) in
  let lsz = read_file_and_hash(m, lpath + (_lp & 0)) in
  let lnch_ok = lsz > 0 ? verify_elf64_zero_libc(gdcc18_o_fbuf(m), lsz) : 0 in
  let st = lsz > 0 ? iterate(vs_stage_step, 5, 64 << 16, m) : 0 in
  let sp = st & 255 in
  let szo = (st >> 8) & 255 in
  let tot = st >> 32 in
  let s_bytes = ssz > 0 ? ssz : 0 in
  let l_bytes = lsz > 0 ? lsz : 0 in
  let tot7 = s_bytes + l_bytes + tot in
  let elf_ok = seed_ok + lnch_ok + szo in
  let zok = (seed_ok == 1 && lnch_ok == 1 && szo == 5) ? 1 : 0 in
  let ok = (zok == 1 && sp == 5 && tot7 <= 1048576) ? 1 : 0 in
  let headroom = 1048576 - tot7 in
  let b = gdcc18_o_out(m) in
  let tmp = gdcc18_o_tmp(m) in
  let _dep = _hs & 0 in
  let len = json_mode == 1 ?
    (let p0 = lit_doc_j1(b) in
     let p1 = p0 + (ok == 1 ? lit_pass(b + p0) : lit_fail(b + p0)) in
     let p2 = p1 + lit_doc_j2(b + p1) in
     let p3 = sbuf_bool(b, p2, seed_ok) in
     let p4 = p3 + lit_doc_j3(b + p3) in
     let p5 = gdcc18_sbuf_u64(b, p4, s_bytes, tmp) in
     let p6 = p5 + lit_doc_j4(b + p5) in
     let p7 = ssz > 0 ? gdcc18_sbuf_raw(b, p6, o_h1(m), 64) : p6 in
     let p8 = p7 + lit_doc_j5(b + p7) in
     let p9 = sbuf_bool(b, p8, lnch_ok) in
     let p10 = p9 + lit_doc_j6(b + p9) in
     let p11 = gdcc18_sbuf_u64(b, p10, sp, tmp) in
     let p12 = p11 + lit_doc_j7(b + p11) in
     let p13 = p12 + (sp == 5 ? lit_pass(b + p12) : lit_fail(b + p12)) in
     let p14 = p13 + lit_doc_j8(b + p13) in
     let p15 = gdcc18_sbuf_u64(b, p14, elf_ok, tmp) in
     let p16 = p15 + lit_doc_j9(b + p15) in
     let p17 = gdcc18_sbuf_u64(b, p16, tot7, tmp) in
     let p18 = p17 + lit_doc_j10(b + p17) in
     let p19 = sbuf_i64(b, p18, headroom, tmp) in
     let p20 = p19 + lit_doc_j11(b + p19) in
     let p21 = sbuf_bool(b, p20, zok) in
     gdcc18_sbuf_byte(b, gdcc18_sbuf_byte(b, p21, 125), 10)) :
    (let p0 = lit_doc_t1(b) in
     let p1 = p0 + (ok == 1 ? lit_pass(b + p0) : lit_fail(b + p0)) in
     let p2 = p1 + lit_doc_t2(b + p1) in
     let p3 = gdcc18_sbuf_u64(b, p2, seed_ok, tmp) in
     let p4 = p3 + lit_doc_t3(b + p3) in
     let p5 = gdcc18_sbuf_u64(b, p4, s_bytes, tmp) in
     let p6 = p5 + lit_doc_t4(b + p5) in
     let p7 = ssz > 0 ? gdcc18_sbuf_raw(b, p6, o_h1(m), 64) : p6 in
     let p8 = p7 + lit_doc_t5(b + p7) in
     let p9 = gdcc18_sbuf_u64(b, p8, lnch_ok, tmp) in
     let p10 = p9 + lit_doc_t6(b + p9) in
     let p11 = gdcc18_sbuf_u64(b, p10, sp, tmp) in
     let p12 = p11 + lit_doc_t7(b + p11) in
     let p13 = p12 + (sp == 5 ? lit_pass(b + p12) : lit_fail(b + p12)) in
     let p14 = p13 + lit_doc_t8(b + p13) in
     let p15 = gdcc18_sbuf_u64(b, p14, elf_ok, tmp) in
     let p16 = p15 + lit_doc_t9(b + p15) in
     let p17 = gdcc18_sbuf_u64(b, p16, tot7, tmp) in
     let p18 = p17 + lit_doc_t10(b + p17) in
     let p19 = gdcc18_sbuf_u64(b, p18, zok, tmp) in
     gdcc18_sbuf_byte(b, p19, 10)) in
  let _w = gdcc18_write_all(1, b, len + _dep) in
  (ok == 1 ? 0 : 1) + (_w & 0);

/// Iterate step forwarding runtime arguments to test execution child.
effect(mmap) fn copy_rt_arg_step(st:int, i:int, av:int, argc:int) -> int =
  (3 + i) >= argc ? st : (3 + i + 1) + (wr_u64_le(av, (3 + i) * 8, cli_argv_ptr(3 + i)) & 0);

/// CLI subcommand compiling and executing a target in isolated mode.
effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, getpid, exit_group) fn cmd_run_test(m:int, argc:int) -> int =
  argc < 3 ? (2 + (gdcc18_write_all(2, gdcc18_o_out(m), lit_usage_main(gdcc18_o_out(m)) - 1) & 0)) :
  let lbin = o_lbin(m) in
  let _lb = lit_launcher(lbin) in
  let defg = o_work(m) in
  let _dg = lit_def_stages(defg) in
  let _env = set_gen_env(m, defg + (_dg & 0)) in
  let outp = o_p1(m) in
  let op0 = lit_rt_pre(outp) in
  let op1 = gdcc18_sbuf_u64(outp, op0, sys_getpid(), gdcc18_o_tmp(m)) in
  let _op2 = lit_rt_suf(outp + op1) in
  let use_bnd = bnd_prepare(m, cli_argv_ptr(2), 3, argc) in
  let src_eff = use_bnd == 1 ? (m + 6353408) : cli_argv_ptr(2) in
  let flg_r = gdcc18_o_tmp(m) + 1024 in
  let _lf_r = buf_set_byte(flg_r, 0, 45) + buf_set_byte(flg_r, 1, 45) + buf_set_byte(flg_r, 2, 100) + buf_set_byte(flg_r, 3, 101) + buf_set_byte(flg_r, 4, 112) + buf_set_byte(flg_r, 5, 0) in
  let av = o_av(m) in
  let _a = (wr_u64_le(av, 0, lbin + (_lb & 0)) + wr_u64_le(av, 8, src_eff) + wr_u64_le(av, 16, outp + (_op2 & 0)) + _env + _lf_r) & 0 in
  let nidx = (iterate(copy_nodep_step, argc - 3, 3 | (3 << 16), m, 3, argc) >> 16) & 65535 in
  let _an = wr_u64_le(av, nidx * 8, 0) in
  let crc = use_bnd < 0 ? 1 : run_child_wait(m, lbin, av + (_a + (_an & 0)), o_ep(m)) in
  let _ubr = use_bnd != 0 ? sys_unlinkat(-100, m + 6353408, 0) : 0 in
  let crc = crc + (_ubr & 0) in
  crc != 0 ? (crc + (sys_unlinkat(-100, outp, 0) & 0)) :
  let _ra = wr_u64_le(av, 0, outp) + wr_u64_le(av, 8, 0) in
  let _re = wr_u64_le(o_ep(m), 0, 0) in
  let rrc = run_child_wait(m, outp, av + ((_ra + _re) & 0), o_ep(m)) in
  rrc + (sys_unlinkat(-100, outp, 0) & 0);


// ---- Pure-GS Bootstrap v2: activate / rollback / verify-receipts ----
/// Writes literal "activate" (8 bytes) into buffer b.
effect(mmap) fn lit_cmd_activate(b:int) -> int = 8 + ((wr_u64_le(b, 0, 7310575256332428129) + buf_set_byte(b, 8, 0)) & 0);

/// Writes literal "--activate" (10 bytes) into buffer b.
effect(mmap) fn lit_cmd_activate2(b:int) -> int = 10 + ((wr_u64_le(b, 0, 7022916617535302957) + wr_u64_le(b, 8, 25972)) & 0);

/// Writes literal "rollback" (8 bytes) into buffer b.
effect(mmap) fn lit_cmd_rollback(b:int) -> int = 8 + ((wr_u64_le(b, 0, 7738135660106379122) + buf_set_byte(b, 8, 0)) & 0);

/// Writes literal "--rollback" (10 bytes) into buffer b.
effect(mmap) fn lit_cmd_rollback2(b:int) -> int = 10 + ((wr_u64_le(b, 0, 7017290382378675501) + wr_u64_le(b, 8, 27491)) & 0);

/// Writes literal "verify-receipts" (15 bytes) into buffer b.
effect(mmap) fn lit_cmd_vrec(b:int) -> int = 15 + ((wr_u64_le(b, 0, 8227365575038494070) + wr_u64_le(b, 8, 32497648475136869)) & 0);

/// Writes literal "--verify-receipts" (17 bytes) into buffer b.
effect(mmap) fn lit_cmd_vrec2(b:int) -> int = 17 + ((wr_u64_le(b, 0, 8747795266263199021) + wr_u64_le(b, 8, 8390321989971440173) + wr_u64_le(b, 16, 115)) & 0);

/// Writes literal "--cas-dir" (9 bytes) into buffer b.
effect(mmap) fn lit_flag_cas_dir(b:int) -> int = 9 + ((wr_u64_le(b, 0, 7594244845231877421) + wr_u64_le(b, 8, 114)) & 0);

/// Writes literal ".gs-cache/cas" (13 bytes) into buffer b.
effect(mmap) fn lit_def_cas_dir(b:int) -> int = 13 + ((wr_u64_le(b, 0, 7521962881231054638) + wr_u64_le(b, 8, 495555129189)) & 0);

/// Writes literal "/current" (8 bytes) into buffer b.
effect(mmap) fn lit_suf_current(b:int) -> int = 8 + ((wr_u64_le(b, 0, 8389754698058785583) + buf_set_byte(b, 8, 0)) & 0);

/// Writes literal "/receipts.jsonl" (15 bytes) into buffer b.
effect(mmap) fn lit_suf_receipts(b:int) -> int = 15 + ((wr_u64_le(b, 0, 8390321989971440175) + wr_u64_le(b, 8, 30520722441514611)) & 0);

/// Writes literal "/.current.tmp." (14 bytes) into buffer b.
effect(mmap) fn lit_suf_cur_tmp(b:int) -> int = 14 + ((wr_u64_le(b, 0, 7954890152741121583) + wr_u64_le(b, 8, 51060407545460)) & 0);

/// Writes literal "\"op\":\"" (6 bytes) into buffer b.
effect(mmap) fn lit_k_op(b:int) -> int = 6 + ((wr_u64_le(b, 0, 37633081241378)) & 0);

/// Writes literal "\"request_id\":\"" (14 bytes) into buffer b.
effect(mmap) fn lit_k_req_id(b:int) -> int = 14 + ((wr_u64_le(b, 0, 8391162085809418786) + wr_u64_le(b, 8, 37633080453471)) & 0);

/// Writes literal "\"prev\":\"" (8 bytes) into buffer b.
effect(mmap) fn lit_k_prev(b:int) -> int = 8 + ((wr_u64_le(b, 0, 2466321637842251810) + buf_set_byte(b, 8, 0)) & 0);

/// Writes literal "\"new\":\"" (7 bytes) into buffer b.
effect(mmap) fn lit_k_new(b:int) -> int = 7 + ((wr_u64_le(b, 0, 9634068914597410)) & 0);

/// Writes literal "\"cas_dir\":\"" (11 bytes) into buffer b.
effect(mmap) fn lit_k_cas_dir(b:int) -> int = 11 + ((wr_u64_le(b, 0, 8244230953998836514) + wr_u64_le(b, 8, 2243106)) & 0);

/// Writes literal "\"prev_receipt_sha256\":\"" (23 bytes) into buffer b.
effect(mmap) fn lit_k_prev_rec(b:int) -> int = 23 + ((wr_u64_le(b, 0, 7310010107288514594) + wr_u64_le(b, 8, 7526464355973031267) + wr_u64_le(b, 16, 9634067820917345)) & 0);

/// Writes literal "activate" (8 bytes) into buffer b.
effect(mmap) fn lit_v_activate(b:int) -> int = 8 + ((wr_u64_le(b, 0, 7310575256332428129) + buf_set_byte(b, 8, 0)) & 0);

/// Writes literal "none" (4 bytes) into buffer b.
effect(mmap) fn lit_v_none(b:int) -> int = 4 + ((wr_u64_le(b, 0, 1701736302)) & 0);

/// Writes literal "ERR[det-compile]: code=E_EFFECT_VIOLATION rc1=" (46 bytes) into buffer b.
effect(mmap) fn lit_err_dc_eff(b:int) -> int = 46 + ((wr_u64_le(b, 0, 3275354310708449861) + wr_u64_le(b, 8, 6729904418288660323) + wr_u64_le(b, 16, 4989255444236279866) + wr_u64_le(b, 24, 6869189296457663839) + wr_u64_le(b, 32, 5713190241726056790) + wr_u64_le(b, 40, 67282331115598)) & 0);

/// Writes literal "ERR det-compile code=E_S1_PARSE rc1=" (36 bytes) into buffer b.
effect(mmap) fn lit_err_dc_s1(b:int) -> int = 36 + ((wr_u64_le(b, 0, 3275354309718594117) + wr_u64_le(b, 8, 2334391181975056227) + wr_u64_le(b, 16, 6007596557931933539) + wr_u64_le(b, 24, 2325356395354939185) + wr_u64_le(b, 32, 1026646898)) & 0);

/// Writes literal "ERR det-compile code=E_S2_RESOLVE rc1=" (38 bytes) into buffer b.
effect(mmap) fn lit_err_dc_s2(b:int) -> int = 38 + ((wr_u64_le(b, 0, 3275354309718594117) + wr_u64_le(b, 8, 2334391181975056227) + wr_u64_le(b, 16, 6007596557931933539) + wr_u64_le(b, 24, 6218432404555718450) + wr_u64_le(b, 32, 67282331115589)) & 0);

/// Writes literal "ERR det-compile code=E_S3_PROJECT rc1=" (38 bytes) into buffer b.
effect(mmap) fn lit_err_dc_s3(b:int) -> int = 38 + ((wr_u64_le(b, 0, 3275354309718594117) + wr_u64_le(b, 8, 2334391181975056227) + wr_u64_le(b, 16, 6007596557931933539) + wr_u64_le(b, 24, 4847362278478077747) + wr_u64_le(b, 32, 67282331115604)) & 0);

/// Writes literal "ERR det-compile code=E_S5_LINK rc1=" (35 bytes) into buffer b.
effect(mmap) fn lit_err_dc_s5(b:int) -> int = 35 + ((wr_u64_le(b, 0, 3275354309718594117) + wr_u64_le(b, 8, 2334391181975056227) + wr_u64_le(b, 16, 6007596557931933539) + wr_u64_le(b, 24, 8223655719187799861) + wr_u64_le(b, 32, 4010339)) & 0);

/// Writes literal " hint=check_syntax_or_type_or_effect_annotation\n" (48 bytes) into buffer b.
effect(mmap) fn lit_err_dc_hs1(b:int) -> int = 48 + ((wr_u64_le(b, 0, 7521923372916762656) + wr_u64_le(b, 8, 8389776692266885989) + wr_u64_le(b, 16, 8751724920987154529) + wr_u64_le(b, 24, 7378408509615859056) + wr_u64_le(b, 32, 7957404654212703590) + wr_u64_le(b, 40, 751660686532244591)) & 0);

/// Writes literal " hint=check_import_or_symbol_resolution\n" (40 bytes) into buffer b.
effect(mmap) fn lit_err_dc_hs2(b:int) -> int = 40 + ((wr_u64_le(b, 0, 7521923372916762656) + wr_u64_le(b, 8, 8030038434941461349) + wr_u64_le(b, 16, 8751443446010442866) + wr_u64_le(b, 24, 8315178041176187501) + wr_u64_le(b, 32, 751660686533553263)) & 0);

/// Writes literal " hint=check_record_projection_or_lower_limits\n" (46 bytes) into buffer b.
effect(mmap) fn lit_err_dc_hs3(b:int) -> int = 46 + ((wr_u64_le(b, 0, 7521923372916762656) + wr_u64_le(b, 8, 8026370502805906277) + wr_u64_le(b, 16, 7307775882664305778) + wr_u64_le(b, 24, 8245914370658890851) + wr_u64_le(b, 32, 7809086059004783711) + wr_u64_le(b, 40, 11490990583145)) & 0);

/// Writes literal " hint=check_elf64_link_constraints\n" (35 bytes) into buffer b.
effect(mmap) fn lit_err_dc_hs5(b:int) -> int = 35 + ((wr_u64_le(b, 0, 7521923372916762656) + wr_u64_le(b, 8, 3919939708320965477) + wr_u64_le(b, 16, 7160560054501662516) + wr_u64_le(b, 24, 7955997360934579823) + wr_u64_le(b, 32, 684916)) & 0);

/// Writes literal "ERR[det-compile]: code=E_S4_EMIT rc1=" (37 bytes) into buffer b.
effect(mmap) fn lit_err_dc_s4(b:int) -> int = 37 + ((wr_u64_le(b, 0, 3275354310708449861) + wr_u64_le(b, 8, 6729904418288660323) + wr_u64_le(b, 16, 4989255444236279866) + wr_u64_le(b, 24, 6073470532831171423) + wr_u64_le(b, 32, 262821605920)) & 0);

/// Writes literal " rc2=" (5 bytes) into buffer b.
effect(mmap) fn lit_err_dc_rc2(b:int) -> int = 5 + ((wr_u64_le(b, 0, 262838383136)) & 0);

/// Writes literal " src=" (5 bytes) into buffer b.
effect(mmap) fn lit_err_dc_src(b:int) -> int = 5 + ((wr_u64_le(b, 0, 263661450016)) & 0);

/// Writes literal " hint=check_effect_mask_or_syscalls\n" (36 bytes) into buffer b.
effect(mmap) fn lit_err_dc_heff(b:int) -> int = 36 + ((wr_u64_le(b, 0, 7521923372916762656) + wr_u64_le(b, 8, 7306640031033811813) + wr_u64_le(b, 16, 6875716118395188323) + wr_u64_le(b, 24, 7017579609837236847) + wr_u64_le(b, 32, 175336556)) & 0);

/// Writes literal " hint=check_s4_emitter_constraints_or_opcode\n" (45 bytes) into buffer b.
effect(mmap) fn lit_err_dc_hs4(b:int) -> int = 45 + ((wr_u64_le(b, 0, 7521923372916762656) + wr_u64_le(b, 8, 7304614790744990565) + wr_u64_le(b, 16, 7160567712613427565) + wr_u64_le(b, 24, 7955997360934579823) + wr_u64_le(b, 32, 8101799199762248564) + wr_u64_le(b, 40, 44650753891)) & 0);

/// Writes literal "ERR[det-compile]: code=E_CLI_NO_EFFECT rc1=" (43 bytes) into buffer b.
effect(mmap) fn lit_err_dc_clinoeff(b:int) -> int = 43 + ((wr_u64_le(b, 0, 3275354310708449861) + wr_u64_le(b, 8, 6729904418288660323) + wr_u64_le(b, 16, 4989255444236279866) + wr_u64_le(b, 24, 6867794127921890143) + wr_u64_le(b, 32, 8223665567480301125) + wr_u64_le(b, 40, 4010339)) & 0);

/// Writes literal " hint=add_effect_or_drop_cli_flag\n" (34 bytes) into buffer b.
effect(mmap) fn lit_err_dc_hclinoeff(b:int) -> int = 34 + ((wr_u64_le(b, 0, 7233130046811629600) + wr_u64_le(b, 8, 8386658421572984676) + wr_u64_le(b, 16, 8101820030086442847) + wr_u64_le(b, 24, 7020098479140397919) + wr_u64_le(b, 32, 2663)) & 0);

/// Writes literal 'ERR[det-compile]: code=E_MISSING_DEP rc1=' (41 bytes) into buffer b.
effect(mmap) fn lit_err_dc_mdep(b:int) -> int = 41 + ((wr_u64_le(b, 0, 3275354310708449861) + wr_u64_le(b, 8, 6729904418288660323) + wr_u64_le(b, 16, 4989255444236279866) + wr_u64_le(b, 24, 5138124847104740703) + wr_u64_le(b, 32, 3558813613664060511) + wr_u64_le(b, 40, 61)) & 0);
/// Writes literal ' hint=check_dep_path_and_permissions\n' (37 bytes) into buffer b.
effect(mmap) fn lit_err_dc_hmdep(b:int) -> int = 37 + ((wr_u64_le(b, 0, 7521923372916762656) + wr_u64_le(b, 8, 6877108112766755685) + wr_u64_le(b, 16, 7236828713633210736) + wr_u64_le(b, 24, 8319108855475040351) + wr_u64_le(b, 32, 44886290281)) & 0);
/// Writes literal 'E_DUP_SYMBOL duplicate_fn:' (26 bytes) into buffer b.
effect(mmap) fn lit_dg_dup(b:int) -> int = 26 + ((wr_u64_le(b, 0, 6436593091075137349) + wr_u64_le(b, 8, 8103493194405069389) + wr_u64_le(b, 16, 7376726265180678508) + wr_u64_le(b, 24, 14958)) & 0);
/// Writes literal 'E_UNDEFINED_SYMBOL' (18 bytes) into buffer b.
effect(mmap) fn lit_dg_undef(b:int) -> int = 18 + ((wr_u64_le(b, 0, 5279983772812795717) + wr_u64_le(b, 8, 4777572994325431630) + wr_u64_le(b, 16, 19535)) & 0);
/// Writes literal 'E_ARITY' (7 bytes) into buffer b.
effect(mmap) fn lit_dg_arity(b:int) -> int = 7 + ((wr_u64_le(b, 0, 25143946816610117)) & 0);
/// Writes literal ' got=' (5 bytes) into buffer b.
effect(mmap) fn lit_dg_got(b:int) -> int = 5 + ((wr_u64_le(b, 0, 263946463008)) & 0);
/// Writes literal ':expected=' (10 bytes) into buffer b.
effect(mmap) fn lit_dg_exp(b:int) -> int = 10 + ((wr_u64_le(b, 0, 7310577382458942778) + wr_u64_le(b, 8, 15716)) & 0);
/// Writes literal 'E_EFFECT_VIOLATION' (18 bytes) into buffer b.
effect(mmap) fn lit_dg_eff(b:int) -> int = 18 + ((wr_u64_le(b, 0, 6071772890754539333) + wr_u64_le(b, 8, 5283920058815960671) + wr_u64_le(b, 16, 20047)) & 0);
/// Writes literal "E_S2_STR_LIT_ARG" (16 bytes) into buffer b.
effect(mmap) fn lit_dg_str_lit_arg(b:int) -> int = 16 + ((wr_u64_le(b, 0, 5932458277485109061) + wr_u64_le(b, 8, 5139242002474945631)) & 0);
/// Writes literal "GS_ERR|" (7 bytes) into buffer b.
effect(mmap) fn lit_gserr_pfx(b:int) -> int = 7 + ((wr_u64_le(b, 0, 34993410416792391)) & 0);
/// Writes literal "E_CLI_NO_EFFECT" (15 bytes) into buffer b.
effect(mmap) fn lit_gserr_clinoeff(b:int) -> int = 15 + ((wr_u64_le(b, 0, 5714609745596473157) + wr_u64_le(b, 8, 23717862854509919)) & 0);
/// Writes literal "E_MISSING_DEP" (13 bytes) into buffer b.
effect(mmap) fn lit_gserr_mdep(b:int) -> int = 13 + ((wr_u64_le(b, 0, 5641131625435455301) + wr_u64_le(b, 8, 344759492423)) & 0);
/// Writes literal "E_S1_PARSE" (10 bytes) into buffer b.
effect(mmap) fn lit_gserr_s1(b:int) -> int = 10 + ((wr_u64_le(b, 0, 5927106954375946053) + wr_u64_le(b, 8, 17747)) & 0);
/// Writes literal "E_S2_RESOLVE" (12 bytes) into buffer b.
effect(mmap) fn lit_gserr_s2(b:int) -> int = 12 + ((wr_u64_le(b, 0, 6000292647360749381) + wr_u64_le(b, 8, 1163283535)) & 0);
/// Writes literal "E_S3_PROJECT" (12 bytes) into buffer b.
effect(mmap) fn lit_gserr_s3(b:int) -> int = 12 + ((wr_u64_le(b, 0, 5715719246899797829) + wr_u64_le(b, 8, 1413694794)) & 0);
/// Writes literal "E_S4_EMIT" (9 bytes) into buffer b.
effect(mmap) fn lit_gserr_s4(b:int) -> int = 9 + ((wr_u64_le(b, 0, 5281954213177548613) + wr_u64_le(b, 8, 84)) & 0);
/// Writes literal "E_S5_LINK" (9 bytes) into buffer b.
effect(mmap) fn lit_gserr_s5(b:int) -> int = 9 + ((wr_u64_le(b, 0, 5641123980058517317) + wr_u64_le(b, 8, 75)) & 0);
/// Writes literal ":0:0|" (5 bytes) into buffer b.
effect(mmap) fn lit_gserr_loc0(b:int) -> int = 5 + ((wr_u64_le(b, 0, 533385064506)) & 0);
/// Writes literal " rc1=" (5 bytes) into buffer b.
effect(mmap) fn lit_gserr_rc1(b:int) -> int = 5 + ((wr_u64_le(b, 0, 262821605920)) & 0);
/// Writes literal "add_effect_or_drop_cli_flag" (27 bytes) into buffer b.
effect(mmap) fn lit_gserr_hclinoeff(b:int) -> int = 27 + ((wr_u64_le(b, 0, 7306640031033353313) + wr_u64_le(b, 8, 8242818163094287459) + wr_u64_le(b, 16, 7376730628900745327) + wr_u64_le(b, 24, 6775148)) & 0);
/// Writes literal "check_dep_path_and_permissions" (30 bytes) into buffer b.
effect(mmap) fn lit_gserr_hmdep(b:int) -> int = 30 + ((wr_u64_le(b, 0, 7306069410335516771) + wr_u64_le(b, 8, 7016441593526771568) + wr_u64_le(b, 16, 7596853926446457966) + wr_u64_le(b, 24, 126918152778611)) & 0);
/// Writes literal "check_syntax_or_type_or_effect_annotation" (41 bytes) into buffer b.
effect(mmap) fn lit_gserr_hs1(b:int) -> int = 41 + ((wr_u64_le(b, 0, 8751443415744735331) + wr_u64_le(b, 8, 6877682036780397678) + wr_u64_le(b, 16, 6877682036462614900) + wr_u64_le(b, 24, 7016454714718316133) + wr_u64_le(b, 32, 8028075772678729326) + wr_u64_le(b, 40, 110)) & 0);
/// Writes literal "check_import_or_symbol_resolution" (33 bytes) into buffer b.
effect(mmap) fn lit_gserr_hs2(b:int) -> int = 33 + ((wr_u64_le(b, 0, 7883937537522493539) + wr_u64_le(b, 8, 6877682036714401648) + wr_u64_le(b, 16, 8241425068759808371) + wr_u64_le(b, 24, 8028075858443858789) + wr_u64_le(b, 32, 110)) & 0);
/// Writes literal "check_record_projection_or_lower_limits" (39 bytes) into buffer b.
effect(mmap) fn lit_gserr_hs3(b:int) -> int = 39 + ((wr_u64_le(b, 0, 7310010060009465955) + wr_u64_le(b, 8, 8030604640564440931) + wr_u64_le(b, 16, 6876556179756246378) + wr_u64_le(b, 24, 8243126013414830703) + wr_u64_le(b, 32, 32497618477739103)) & 0);
/// Writes literal "check_s4_emitter_constraints_or_opcode" (38 bytes) into buffer b.
effect(mmap) fn lit_gserr_hs4(b:int) -> int = 38 + ((wr_u64_le(b, 0, 3779469427127707747) + wr_u64_le(b, 8, 8243122736305366367) + wr_u64_le(b, 16, 7021802808146879327) + wr_u64_le(b, 24, 6877682036697755241) + wr_u64_le(b, 32, 111482039922799)) & 0);
/// Writes literal "check_elf64_link_constraints" (28 bytes) into buffer b.
effect(mmap) fn lit_gserr_hs5(b:int) -> int = 28 + ((wr_u64_le(b, 0, 7810754043577722979) + wr_u64_le(b, 8, 7741240723671103078) + wr_u64_le(b, 16, 7021802808146879327) + wr_u64_le(b, 24, 1937010281)) & 0);

/// Writes literal "ERR[activate]: cas_sha256 and evidence_sha256 must be 64 lowercase he..." (77 bytes) into buffer b.
effect(mmap) fn lit_ea_hex(b:int) -> int = 77 + ((wr_u64_le(b, 0, 7598807741075968581) + wr_u64_le(b, 8, 7142773181818102134) + wr_u64_le(b, 16, 3833233334085841761) + wr_u64_le(b, 24, 8531260684843950134) + wr_u64_le(b, 32, 8313474914877531241) + wr_u64_le(b, 40, 8461454692091847016) + wr_u64_le(b, 48, 3762230158524707955) + wr_u64_le(b, 56, 7017578424494418976) + wr_u64_le(b, 64, 7142841385943590259) + wr_u64_le(b, 72, 44886548840)) & 0);

/// Writes literal "ERR[activate]: CAS artifact missing or SHA-256 mismatch (fail-closed)\n" (70 bytes) into buffer b.
effect(mmap) fn lit_ea_cas(b:int) -> int = 70 + ((wr_u64_le(b, 0, 7598807741075968581) + wr_u64_le(b, 8, 4836930172604408182) + wr_u64_le(b, 16, 7379557499027870529) + wr_u64_le(b, 24, 8319108854100288353) + wr_u64_le(b, 32, 5989913326013345385) + wr_u64_le(b, 40, 7863344551491879240) + wr_u64_le(b, 48, 2335225758293521257) + wr_u64_le(b, 56, 7810136122438280744) + wr_u64_le(b, 64, 11172894307183)) & 0);

/// Writes literal "ERR[activate]: atomic symlink+rename failed\n" (44 bytes) into buffer b.
effect(mmap) fn lit_ea_sym(b:int) -> int = 44 + ((wr_u64_le(b, 0, 7598807741075968581) + wr_u64_le(b, 8, 6998657993742246262) + wr_u64_le(b, 16, 8751374112253636468) + wr_u64_le(b, 24, 7309952885589634157) + wr_u64_le(b, 32, 7593462736050020718) + wr_u64_le(b, 40, 174351724)) & 0);

/// Writes literal "ERR[activate]: failed to append receipt\n" (40 bytes) into buffer b.
effect(mmap) fn lit_ea_rec(b:int) -> int = 40 + ((wr_u64_le(b, 0, 7598807741075968581) + wr_u64_le(b, 8, 7358945963931885942) + wr_u64_le(b, 16, 8031079651078859105) + wr_u64_le(b, 24, 2334111888841924896) + wr_u64_le(b, 32, 753350635652605298) + buf_set_byte(b, 40, 0)) & 0);

/// Writes literal "usage: gs-seed activate <cas_sha256> <consumer_dir> <evidence_sha256>..." (110 bytes) into buffer b.
effect(mmap) fn lit_ea_use(b:int) -> int = 110 + ((wr_u64_le(b, 0, 7431003592361866101) + wr_u64_le(b, 8, 6998704207590272371) + wr_u64_le(b, 16, 2334399943808742499) + wr_u64_le(b, 24, 7018986873051767612) + wr_u64_le(b, 32, 8026325070084715826) + wr_u64_le(b, 40, 7232625306533983086) + wr_u64_le(b, 48, 7599372730147697257) + wr_u64_le(b, 56, 7526464291330745700) + wr_u64_le(b, 64, 8240215394773971553) + wr_u64_le(b, 72, 7592915535742202213) + wr_u64_le(b, 80, 7017502317198990692) + wr_u64_le(b, 88, 7222683578161966451) + wr_u64_le(b, 96, 3255358300220191337) + wr_u64_le(b, 104, 11396401034090)) & 0);

/// Writes literal "usage: gs-seed rollback <consumer_dir> [--json]\n" (48 bytes) into buffer b.
effect(mmap) fn lit_er_use(b:int) -> int = 48 + ((wr_u64_le(b, 0, 7431003592361866101) + wr_u64_le(b, 8, 8223683306235047283) + wr_u64_le(b, 16, 2336070101635984495) + wr_u64_le(b, 24, 7308626908926665532) + wr_u64_le(b, 32, 6566316917821562738) + wr_u64_le(b, 40, 746874538170133805) + buf_set_byte(b, 48, 0)) & 0);

/// Writes literal "ERR[rollback]: current symlink missing\n" (39 bytes) into buffer b.
effect(mmap) fn lit_er_cur(b:int) -> int = 39 + ((wr_u64_le(b, 0, 7812741990530044485) + wr_u64_le(b, 8, 7142773181917651298) + wr_u64_le(b, 16, 8295758531113677429) + wr_u64_le(b, 24, 7863403071348174201) + wr_u64_le(b, 32, 2928473680343913)) & 0);

/// Writes literal "ERR[rollback]: no previous version in receipts\n" (47 bytes) into buffer b.
effect(mmap) fn lit_er_prev(b:int) -> int = 47 + ((wr_u64_le(b, 0, 7812741990530044485) + wr_u64_le(b, 8, 7935406716334858594) + wr_u64_le(b, 16, 8028077988848345199) + wr_u64_le(b, 24, 7598542776403260277) + wr_u64_le(b, 32, 7309940803757960815) + wr_u64_le(b, 40, 2941693706462563)) & 0);

/// Writes literal "ERR[rollback]: previous CAS artifact missing or SHA-256 mismatch\n" (65 bytes) into buffer b.
effect(mmap) fn lit_er_cas(b:int) -> int = 65 + ((wr_u64_le(b, 0, 7812741990530044485) + wr_u64_le(b, 8, 8079521904410714466) + wr_u64_le(b, 16, 2338341752906605938) + wr_u64_le(b, 24, 7598824232760590659) + wr_u64_le(b, 32, 8316298173075382630) + wr_u64_le(b, 40, 2338053341523634547) + wr_u64_le(b, 48, 2321101147579959379) + wr_u64_le(b, 56, 7521983764435790189) + wr_u64_le(b, 64, 10)) & 0);

/// Writes literal "ERR[rollback]: atomic symlink+rename failed\n" (44 bytes) into buffer b.
effect(mmap) fn lit_er_sym(b:int) -> int = 44 + ((wr_u64_le(b, 0, 7812741990530044485) + wr_u64_le(b, 8, 6998657993841795426) + wr_u64_le(b, 16, 8751374112253636468) + wr_u64_le(b, 24, 7309952885589634157) + wr_u64_le(b, 32, 7593462736050020718) + wr_u64_le(b, 40, 174351724)) & 0);

/// Writes literal "ERR[rollback]: failed to append receipt\n" (40 bytes) into buffer b.
effect(mmap) fn lit_er_rec(b:int) -> int = 40 + ((wr_u64_le(b, 0, 7812741990530044485) + wr_u64_le(b, 8, 7358945964031435106) + wr_u64_le(b, 16, 8031079651078859105) + wr_u64_le(b, 24, 2334111888841924896) + wr_u64_le(b, 32, 753350635652605298) + buf_set_byte(b, 40, 0)) & 0);

/// Writes literal "usage: gs-seed verify-receipts <consumer_dir> [--json]\n" (55 bytes) into buffer b.
effect(mmap) fn lit_ev_use(b:int) -> int = 55 + ((wr_u64_le(b, 0, 7431003592361866101) + wr_u64_le(b, 8, 8511913682386759027) + wr_u64_le(b, 16, 7309955144608215653) + wr_u64_le(b, 24, 4332589785469773155) + wr_u64_le(b, 32, 8243115044186779491) + wr_u64_le(b, 40, 3268241407166997599) + wr_u64_le(b, 48, 2917478664727085)) & 0);

/// Writes literal "ERR[verify-receipts]: receipts.jsonl missing or empty\n" (54 bytes) into buffer b.
effect(mmap) fn lit_ev_miss(b:int) -> int = 54 + ((wr_u64_le(b, 0, 7598247080340116037) + wr_u64_le(b, 8, 7594585633988639078) + wr_u64_le(b, 16, 7309940580223775856) + wr_u64_le(b, 24, 7651179760888407395) + wr_u64_le(b, 32, 8316298172941889395) + wr_u64_le(b, 40, 2338053341523634547) + wr_u64_le(b, 48, 11516760845669)) & 0);

/// Writes literal "ERR[verify-receipts]: chain break at line " (42 bytes) into buffer b.
effect(mmap) fn lit_ev_brk(b:int) -> int = 42 + ((wr_u64_le(b, 0, 7598247080340116037) + wr_u64_le(b, 8, 7594585633988639078) + wr_u64_le(b, 16, 7521891237686899824) + wr_u64_le(b, 24, 7018141360103254369) + wr_u64_le(b, 32, 7956009103373967467) + wr_u64_le(b, 40, 8293)) & 0);

/// Writes literal "GS_ACTIVATE=OK request_id=" (26 bytes) into buffer b.
effect(mmap) fn lit_ga_ok(b:int) -> int = 26 + ((wr_u64_le(b, 0, 6217593408397988679) + wr_u64_le(b, 8, 8223655723280979009) + wr_u64_le(b, 16, 7592915535742202213) + wr_u64_le(b, 24, 15716)) & 0);

/// Writes literal "GS_ACTIVATE=IDEMPOTENT request_id=" (34 bytes) into buffer b.
effect(mmap) fn lit_ga_idem(b:int) -> int = 34 + ((wr_u64_le(b, 0, 6217593408397988679) + wr_u64_le(b, 8, 5567931595664741441) + wr_u64_le(b, 16, 8223665614725861200) + wr_u64_le(b, 24, 7592915535742202213) + wr_u64_le(b, 32, 15716)) & 0);

/// Writes literal " consumer=" (10 bytes) into buffer b.
effect(mmap) fn lit_ga_cons(b:int) -> int = 10 + ((wr_u64_le(b, 0, 7308626908926665504) + wr_u64_le(b, 8, 15730)) & 0);

/// Writes literal " artifact=" (10 bytes) into buffer b.
effect(mmap) fn lit_ga_art(b:int) -> int = 10 + ((wr_u64_le(b, 0, 7161117485607051552) + wr_u64_le(b, 8, 15732)) & 0);

/// Writes literal " active=" (8 bytes) into buffer b.
effect(mmap) fn lit_ga_act(b:int) -> int = 8 + ((wr_u64_le(b, 0, 4424072404257693984) + buf_set_byte(b, 8, 0)) & 0);

/// Writes literal " prev=" (6 bytes) into buffer b.
effect(mmap) fn lit_ga_prev(b:int) -> int = 6 + ((wr_u64_le(b, 0, 67578717433888)) & 0);

/// Writes literal " new=" (5 bytes) into buffer b.
effect(mmap) fn lit_ga_new(b:int) -> int = 5 + ((wr_u64_le(b, 0, 263996141088)) & 0);

/// Writes literal " bytes=" (7 bytes) into buffer b.
effect(mmap) fn lit_ga_bytes(b:int) -> int = 7 + ((wr_u64_le(b, 0, 17296853162353184)) & 0);

/// Writes literal "GS_ROLLBACK=OK consumer=" (24 bytes) into buffer b.
effect(mmap) fn lit_gr_ok(b:int) -> int = 24 + ((wr_u64_le(b, 0, 4777277208301359943) + wr_u64_le(b, 8, 7142791812712448833) + wr_u64_le(b, 16, 4427712904454958703) + buf_set_byte(b, 24, 0)) & 0);

/// Writes literal "GS_VERIFY_RECEIPTS=PASS consumer=" (33 bytes) into buffer b.
effect(mmap) fn lit_gv_ok(b:int) -> int = 33 + ((wr_u64_le(b, 0, 5064669713710142279) + wr_u64_le(b, 8, 5785231351562264409) + wr_u64_le(b, 16, 2329296972264854356) + wr_u64_le(b, 24, 8243115044186779491) + wr_u64_le(b, 32, 61)) & 0);

/// Writes literal " lines=" (7 bytes) into buffer b.
effect(mmap) fn lit_gv_lines(b:int) -> int = 7 + ((wr_u64_le(b, 0, 17296853060643872)) & 0);

/// Writes literal " head=" (6 bytes) into buffer b.
effect(mmap) fn lit_gv_head(b:int) -> int = 6 + ((wr_u64_le(b, 0, 67501340059680)) & 0);

/// Writes literal "{\"status\":\"OK\",\"consumer\":\"" (27 bytes) into buffer b.
effect(mmap) fn lit_ja_ok(b:int) -> int = 27 + ((wr_u64_le(b, 0, 8319683848551211643) + wr_u64_le(b, 8, 2462380803110353442) + wr_u64_le(b, 16, 8243115044186779491) + wr_u64_le(b, 24, 2243106)) & 0);

/// Writes literal "{\"status\":\"IDEMPOTENT\",\"request_id\":\"" (37 bytes) into buffer b.
effect(mmap) fn lit_ja_idem(b:int) -> int = 37 + ((wr_u64_le(b, 0, 8319683848551211643) + wr_u64_le(b, 8, 5786357255828027938) + wr_u64_le(b, 16, 2462380841750582351) + wr_u64_le(b, 24, 6878249410500846962) + wr_u64_le(b, 32, 147004220521)) & 0);

/// Writes literal "\",\"artifact\":\"" (14 bytes) into buffer b.
effect(mmap) fn lit_ja_art(b:int) -> int = 14 + ((wr_u64_le(b, 0, 7379557499027991586) + wr_u64_le(b, 8, 37633081500513)) & 0);

/// Writes literal "\",\"active\":\"" (12 bytes) into buffer b.
effect(mmap) fn lit_ja_act(b:int) -> int = 12 + ((wr_u64_le(b, 0, 8532478939210329122) + wr_u64_le(b, 8, 574235237)) & 0);

/// Writes literal "\",\"consumer\":\"" (14 bytes) into buffer b.
effect(mmap) fn lit_ja_cons(b:int) -> int = 14 + ((wr_u64_le(b, 0, 8463229549442903074) + wr_u64_le(b, 8, 37633081369965)) & 0);

/// Writes literal "\",\"replayed\":true}\n" (19 bytes) into buffer b.
effect(mmap) fn lit_ja_rep(b:int) -> int = 19 + ((wr_u64_le(b, 0, 7020109500172610594) + wr_u64_le(b, 8, 8462954442816513401) + wr_u64_le(b, 16, 687461)) & 0);

/// Writes literal "\",\"prev\":\"" (10 bytes) into buffer b.
effect(mmap) fn lit_ja_prev(b:int) -> int = 10 + ((wr_u64_le(b, 0, 2483283786723372066) + wr_u64_le(b, 8, 8762)) & 0);

/// Writes literal "\",\"new\":\"" (9 bytes) into buffer b.
effect(mmap) fn lit_ja_new(b:int) -> int = 9 + ((wr_u64_le(b, 0, 4189041880931118114) + wr_u64_le(b, 8, 34)) & 0);

/// Writes literal "\"}\n" (3 bytes) into buffer b.
effect(mmap) fn lit_ja_end(b:int) -> int = 3 + ((wr_u64_le(b, 0, 687394)) & 0);

/// Writes literal "{\"status\":\"PASS\",\"consumer\":\"" (29 bytes) into buffer b.
effect(mmap) fn lit_jv_ok(b:int) -> int = 29 + ((wr_u64_le(b, 0, 8319683848551211643) + wr_u64_le(b, 8, 2473412160338934306) + wr_u64_le(b, 16, 7887337240561656364) + wr_u64_le(b, 24, 147004224101)) & 0);

/// Writes literal "\",\"lines\":" (10 bytes) into buffer b.
effect(mmap) fn lit_jv_lines(b:int) -> int = 10 + ((wr_u64_le(b, 0, 8315173686074289186) + wr_u64_le(b, 8, 14882)) & 0);

/// Writes literal ",\"head\":\"" (9 bytes) into buffer b.
effect(mmap) fn lit_jv_head(b:int) -> int = 9 + ((wr_u64_le(b, 0, 4189020972883911212) + wr_u64_le(b, 8, 34)) & 0);

/// Writes literal "{\"status\":\"FAIL\",\"code\":\"RECEIPT_CHAIN_BREAK\",\"detail\":\"pr..." (98 bytes) into buffer b.
effect(mmap) fn lit_jv_fail(b:int) -> int = 98 + ((wr_u64_le(b, 0, 8319683848551211643) + wr_u64_le(b, 8, 2471430840217909794) + wr_u64_le(b, 16, 4189022085447885356) + wr_u64_le(b, 24, 6075436459152986658) + wr_u64_le(b, 32, 4782627405825590111) + wr_u64_le(b, 40, 7215378078804034898) + wr_u64_le(b, 48, 2466321594958574693) + wr_u64_le(b, 56, 7162256536736461424) + wr_u64_le(b, 64, 7018986873069529445) + wr_u64_le(b, 72, 7886763289868645682) + wr_u64_le(b, 80, 7143320485254886497) + wr_u64_le(b, 88, 2482157865430904431) + wr_u64_le(b, 96, 8762)) & 0);

/// Writes literal "\",\"line\":" (9 bytes) into buffer b.
effect(mmap) fn lit_jv_line(b:int) -> int = 9 + ((wr_u64_le(b, 0, 2478508569002126370) + wr_u64_le(b, 8, 58)) & 0);

/// Writes literal "}\n" (2 bytes) into buffer b.
effect(mmap) fn lit_jv_fend(b:int) -> int = 2 + ((wr_u64_le(b, 0, 2685)) & 0);

/// Writes literal "{\"op\":\"activate\",\"request_id\":\"" (31 bytes) into buffer b.
effect(mmap) fn lit_rl_p1(b:int) -> int = 31 + ((wr_u64_le(b, 0, 6999220690476802683) + wr_u64_le(b, 8, 2478515131884598371) + wr_u64_le(b, 16, 8315181416903221804) + wr_u64_le(b, 24, 9634068596088692)) & 0);

/// Writes literal "\",\"source\":\"cas\",\"cas_dir\":\"" (28 bytes) into buffer b.
effect(mmap) fn lit_rl_p2(b:int) -> int = 28 + ((wr_u64_le(b, 0, 7165919078633319458) + wr_u64_le(b, 8, 2482434898015167077) + wr_u64_le(b, 16, 7594299820813263404) + wr_u64_le(b, 24, 574235250)) & 0);

/// Writes literal "\",\"consumer\":\"" (14 bytes) into buffer b.
effect(mmap) fn lit_rl_p3(b:int) -> int = 14 + ((wr_u64_le(b, 0, 8463229549442903074) + wr_u64_le(b, 8, 37633081369965)) & 0);

/// Writes literal "\",\"prev\":\"" (10 bytes) into buffer b.
effect(mmap) fn lit_rl_p4(b:int) -> int = 10 + ((wr_u64_le(b, 0, 2483283786723372066) + wr_u64_le(b, 8, 8762)) & 0);

/// Writes literal "\",\"new\":\"" (9 bytes) into buffer b.
effect(mmap) fn lit_rl_p5(b:int) -> int = 9 + ((wr_u64_le(b, 0, 4189041880931118114) + wr_u64_le(b, 8, 34)) & 0);

/// Writes literal "\",\"evidence_sha256\":\"" (21 bytes) into buffer b.
effect(mmap) fn lit_rl_p6(b:int) -> int = 21 + ((wr_u64_le(b, 0, 7306080452725582882) + wr_u64_le(b, 8, 3630297619368338286) + wr_u64_le(b, 16, 147004208693)) & 0);

/// Writes literal "\",\"prev_receipt_sha256\":\"" (25 bytes) into buffer b.
effect(mmap) fn lit_rl_p7(b:int) -> int = 25 + ((wr_u64_le(b, 0, 6878797023036976162) + wr_u64_le(b, 8, 6878246128876479858) + wr_u64_le(b, 16, 4188970205514393715) + wr_u64_le(b, 24, 34)) & 0);

/// Writes literal "\",\"bytes\":" (10 bytes) into buffer b.
effect(mmap) fn lit_rl_p8(b:int) -> int = 10 + ((wr_u64_le(b, 0, 8315180351695760418) + wr_u64_le(b, 8, 14882)) & 0);

/// Writes literal "{\"op\":\"rollback\",\"source\":\"cas\",\"cas_dir\":\"" (43 bytes) into buffer b.
effect(mmap) fn lit_rr_p1(b:int) -> int = 43 + ((wr_u64_le(b, 0, 8224199789121577595) + wr_u64_le(b, 8, 2480185289711840367) + wr_u64_le(b, 16, 7305808869231632940) + wr_u64_le(b, 24, 3180231148989200930) + wr_u64_le(b, 32, 8244230953998836514) + wr_u64_le(b, 40, 2243106)) & 0);


/// Returns arena offset for o_v2_art (m + 7000000).
fn o_v2_art(m:int) -> int = m + 7000000;
/// Returns arena offset for o_v2_lnk (m + 7000512).
fn o_v2_lnk(m:int) -> int = m + 7000512;
/// Returns arena offset for o_v2_rec (m + 7001024).
fn o_v2_rec(m:int) -> int = m + 7001024;
/// Returns arena offset for o_v2_tmp (m + 7001536).
fn o_v2_tmp(m:int) -> int = m + 7001536;
/// Returns arena offset for o_v2_prev (m + 7002048).
fn o_v2_prev(m:int) -> int = m + 7002048;
/// Returns arena offset for o_v2_cas (m + 7002560).
fn o_v2_cas(m:int) -> int = m + 7002560;
/// Returns arena offset for o_v2_hex (m + 7003072).
fn o_v2_hex(m:int) -> int = m + 7003072;
/// Returns arena offset for o_v2_exp (m + 7003200).
fn o_v2_exp(m:int) -> int = m + 7003200;
/// Returns arena offset for o_v2_got (m + 7003328).
fn o_v2_got(m:int) -> int = m + 7003328;
/// Returns arena offset for o_v2_rbp (m + 7004608).
fn o_v2_rbp(m:int) -> int = m + 7004608;
/// Returns arena offset for o_v2_rbc (m + 7004864).
fn o_v2_rbc(m:int) -> int = m + 7004864;
/// Returns arena offset for o_v2_cur (m + 7005376).
fn o_v2_cur(m:int) -> int = m + 7005376;
/// Returns arena offset for o_v2_jb (m + 7006000).
fn o_v2_jb(m:int) -> int = m + 7006000;
/// Returns arena offset for o_v2_lit (m + 7008192).
fn o_v2_lit(m:int) -> int = m + 7008192;
/// Returns arena offset for o_v2_lit2 (m + 7008704).
fn o_v2_lit2(m:int) -> int = m + 7008704;
/// Returns arena offset for o_v2_lit3 (m + 7009216).
fn o_v2_lit3(m:int) -> int = m + 7009216;
/// Returns arena offset for o_v2_op (m + 7009728).
fn o_v2_op(m:int) -> int = m + 7009728;
/// Returns scratch arena offset for canonical JSON slice and key decoding.
fn o_v2_jscr(m:int) -> int = m + 7010048;

/// Iterate step verifying each character is lowercase/uppercase hex.
effect(mmap) fn gdcc18_is_hex64_step(ok:int, i:int, s:int) -> int =
  ok == 0 ? 0 :
  let c = buf_byte(s, i) in
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Returns 1 if C-string at s is a valid 64-character hex digest.
effect(mmap) fn is_hex64(s:int) -> int =
  s == 0 ? 0 :
  cstr_len(s) != 64 ? 0 :
  iterate(gdcc18_is_hex64_step, 64, 1, s);

/// Iterate step writing ASCII '0' into a 64-byte hash buffer.
effect(mmap) fn v2_fill_zero64_step(acc:int, i:int, dst:int) -> int = acc + (buf_set_byte(dst, i, 48) & 0);

/// Fills dst with 64 ASCII '0' characters (genesis receipt hash).
effect(mmap) fn v2_fill_zero64(dst:int) -> int =
  let _z = iterate(v2_fill_zero64_step, 64, 0, dst) in
  let _n = buf_set_byte(dst, 64, 0) in
  64 + ((_z + _n) & 0);

/// Iterate step tracking index after last '/' in path string.
effect(mmap) fn v2_basename_step(last:int, i:int, s:int) -> int =
  let c = buf_byte(s, i) in
  c == 0 ? last :
  c == 47 ? (i + 1) : last;

/// Returns pointer to filename basename component of path s.
effect(mmap) fn v2_basename(s:int) -> int =
  let l = cstr_len(s) in
  let off = l <= 0 ? 0 : iterate(v2_basename_step, l, 0, s) in
  s + off;

/// Concatenates dir and suf strings directly into dst buffer.
effect(mmap) fn v2_join2(dst:int, dir:int, suf:int) -> int =
  let p0 = cstr_cat_into(dst, 0, dir, 480) in
  let p1 = cstr_cat_into(dst, p0, suf, 511) in
  let _n = buf_set_byte(dst, p1, 0) in
  p1 + (_n & 0);

/// Joins dir and name with '/' into dst buffer for v2 activation.
effect(mmap) fn v2_join_slash(dst:int, dir:int, name:int) -> int =
  let p0 = cstr_cat_into(dst, 0, dir, 440) in
  let p1 = gdcc18_sbuf_byte(dst, p0, 47) in
  let p2 = cstr_cat_into(dst, p1, name, 511) in
  let _n = buf_set_byte(dst, p2, 0) in
  p2 + (_n & 0);

/// Computes SHA-256 hex digest of ptr[0..len] into out_hex.
effect(mmap) fn v2_hash_buf_hex(m:int, ptr:int, len:int, out_hex:int) -> int =
  let c = o_s256(m) in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c, ptr, len) in
  let _f = s256_final_hex(c) in
  let _c = gdcc18_mem_copy(out_hex, c + 240, 64) in
  let _n = buf_set_byte(out_hex, 64, 0) in
  64 + ((_i + _u + _f + _c + _n) & 0);

effect(mmap)
/// Iterate step copying unquoted JSON key bytes from "\"key\":\"" format into out.
fn v2_strip_key_step(pos:int, i:int, key:int, out:int) -> int =
  let _w = buf_set_byte(out, i, buf_byte(key, i + 1)) in
  pos + 1 + (_w & 0);

effect(mmap)
/// Extracts a top-level string value for key using canonical std/codec_json.gs.
fn v2_extract_json_str(m:int, buf:int, blen:int, key:int, out:int, cap:int) -> int =
  let klen = cstr_len(key) in
  (cap < 2 || blen < 4 || klen < 5 || klen > 64) ? -1 :
  (buf_byte(key, 0) != 34 || buf_byte(key, klen - 3) != 34 || buf_byte(key, klen - 2) != 58 || buf_byte(key, klen - 1) != 34) ? -1 :
  let js = o_v2_jscr(m) in
  let kbuf = js + 32 in
  let raw_klen = klen - 4 in
  let _cp = iterate(v2_strip_key_step, raw_klen, 0, key, kbuf) in
  let _kz = buf_set_byte(kbuf, raw_klen, 0) in
  let _sl = slice_make(js, buf, blen) in
  let n = json_get_str(js, kbuf, out, cap - 1, js + 96 + ((_cp + _kz + _sl) & 0)) in
  n < 0 ? -1 :
  let _z = buf_set_byte(out, n, 0) in
  n + (_z & 0);

/// Reads raw bytes of file at path into arena buffer and returns length.
effect(mmap, openat, read, close, fstat) fn v2_read_file_raw(m:int, path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? fd :
  let st = gdcc18_o_stat(m) in
  let sr = sys_fstat(fd, st) in
  sr < 0 ? (sr + (sys_close(fd) & 0)) :
  let sz = rd_u64_le(st, 48) in
  sz > gdcc18_fbuf_cap() - 1 ? (-2002 + (sys_close(fd) & 0)) :
  let got = sz == 0 ? 0 : iterate(gdcc18_read_loop_step, 1024, 0, fd, gdcc18_o_fbuf(m), sz) in
  let _cl = sys_close(fd) in
  got < 0 ? (got + (_cl & 0)) :
  let _z = buf_set_byte(gdcc18_o_fbuf(m), got, 0) in
  got + ((_cl + _z) & 0);

/// Appends len bytes from buf to file at path creating if absent.
effect(mmap, openat, write, close) fn v2_append_file(path:int, buf:int, len:int) -> int =
  let fd = sys_openat(-100, path, 132161, 420) in
  fd < 0 ? fd :
  let w = gdcc18_write_all(fd, buf, len) in
  let _cl = sys_close(fd) in
  w == len ? 0 : (-1 + (_cl & 0));

/// Atomically replaces 'current' symlink via temp link and rename(2).
effect(mmap, symlink, rename, unlinkat, getpid) fn v2_atomic_symlink(m:int, cons_dir:int, target:int) -> int =
  let tmp = o_v2_tmp(m) in
  let lnk = o_v2_lnk(m) in
  let _ls = lit_suf_cur_tmp(o_v2_lit(m)) in
  let p0 = v2_join2(tmp, cons_dir, o_v2_lit(m)) in
  let p1 = gdcc18_sbuf_u64(tmp, p0, sys_getpid(), gdcc18_o_tmp(m)) in
  let _z = buf_set_byte(tmp, p1, 0) in
  let _lc = lit_suf_current(o_v2_lit2(m)) in
  let _jl = v2_join2(lnk, cons_dir, o_v2_lit2(m)) in
  let _u = sys_unlinkat(-100, tmp, 0) in
  let sr = sys_symlink(target, tmp) in
  sr < 0 ? (sr + ((_ls + _z + _lc + _jl + _u) & 0)) :
  let rr = sys_rename(tmp, lnk) in
  rr < 0 ? (rr + (sys_unlinkat(-100, tmp, 0) & 0)) :
  0 + ((_ls + _z + _lc + _jl + _u) & 0);

/// Iterate step finding the next newline byte inside buffer.
effect(mmap) fn v2_next_nl_step(pos:int, _i:int, buf:int, len:int) -> int =
  pos >= len ? len :
  buf_byte(buf, pos) == 10 ? pos : pos + 1;

/// Returns offset of newline or end-of-buffer starting at start.
effect(mmap) fn v2_line_end(buf:int, start:int, len:int) -> int =
  let nl = iterate(v2_next_nl_step, len - start + 1, start, buf, len) in
  nl;

/// Iterate step locating the final non-empty line in a JSONL buffer.
effect(mmap) fn v2_last_line_step(st:int, _i:int, buf:int, len:int) -> int =
  let cur = st & 16777215 in
  let last_s = (st >> 24) & 16777215 in
  cur >= len ? st :
  let nl = v2_line_end(buf, cur, len) in
  let le = nl < len ? nl + 1 : len in
  nl == cur ? (le | (last_s << 24)) :
  (le | (cur << 24));

/// Reads receipt log and extracts SHA-256 hash of its last entry.
effect(mmap, openat, read, close, fstat) fn v2_last_receipt_hash(m:int, rec_path:int, out_hex:int) -> int =
  let n = v2_read_file_raw(m, rec_path) in
  n <= 0 ? v2_fill_zero64(out_hex) :
  let fb = gdcc18_o_fbuf(m) in
  let st = iterate(v2_last_line_step, 4096, 0, fb, n) in
  let last_s = (st >> 24) & 16777215 in
  let nl = v2_line_end(fb, last_s, n) in
  let le = nl < n ? nl + 1 : n in
  nl <= last_s ? v2_fill_zero64(out_hex) :
  v2_hash_buf_hex(m, fb + last_s, le - last_s, out_hex);

/// Iterate step scanning receipt log for an existing request_id.
effect(mmap) fn v2_has_rid_step(st:int, _i:int, m:int, fb:int, len:int, rid:int) -> int =
  let found = (st >> 32) & 1 in
  found == 1 ? st :
  let cur = st & 16777215 in
  cur >= len ? (st | (1 << 33)) :
  let nl = v2_line_end(fb, cur, len) in
  let le = nl < len ? nl + 1 : len in
  nl == cur ? le :
  let _lk = lit_k_req_id(o_v2_lit(m)) in
  let gl = v2_extract_json_str(m, fb + cur, nl - cur, o_v2_lit(m), o_v2_got(m), 255) in
  (gl >= 0 && gdcc18_cstr_eq(o_v2_got(m), rid) == 1) ? (le | (1 << 32)) : le;

/// Returns 1 if request_id already appears in receipt log, else 0.
effect(mmap, openat, read, close, fstat) fn v2_has_request_id(m:int, rec_path:int, rid:int) -> int =
  let n = v2_read_file_raw(m, rec_path) in
  n <= 0 ? 0 :
  let st = iterate(v2_has_rid_step, 4096, 0, m, gdcc18_o_fbuf(m), n, rid) in
  (st >> 32) & 1;

/// Iterate step locating the previous valid receipt entry in log.
effect(mmap) fn v2_find_prev_step(st:int, _i:int, m:int, fb:int, len:int) -> int =
  let cur = st & 16777215 in
  let ok = (st >> 24) & 1 in
  cur >= len ? st :
  let nl = v2_line_end(fb, cur, len) in
  let le = nl < len ? nl + 1 : len in
  nl == cur ? (le | (ok << 24)) :
  let _lk1 = lit_k_op(o_v2_lit(m)) in
  let _lk2 = lit_k_prev(o_v2_lit2(m)) in
  let _lk3 = lit_k_cas_dir(o_v2_lit3(m)) in
  let ol = v2_extract_json_str(m, fb + cur, nl - cur, o_v2_lit(m), o_v2_op(m), 63) in
  let pl = v2_extract_json_str(m, fb + cur, nl - cur, o_v2_lit2(m), o_v2_got(m), 127) in
  let is_act = (ol == 8 && buf_byte(o_v2_op(m), 0) == 97 && buf_byte(o_v2_op(m), 1) == 99) ? 1 : 0 in
  let valid_p = (is_act == 1 && is_hex64(o_v2_got(m)) == 1) ? 1 : 0 in
  valid_p == 1 ? (
    let _cp = gdcc18_mem_copy(o_v2_rbp(m), o_v2_got(m), 65) in
    let cl = v2_extract_json_str(m, fb + cur, nl - cur, o_v2_lit3(m), o_v2_rbc(m), 511) in
    le | (1 << 24) + ((_cp + cl + _lk1 + _lk2 + _lk3) & 0)
  ) : (le | (ok << 24) + ((_lk1 + _lk2 + _lk3) & 0));

/// Iterate step parsing activation CLI flags and values.
effect(mmap) fn v2_parse_act_flags_step(st:int, i:int, argc:int) -> int =
  let skip = st & 1 in
  let jm = (st >> 1) & 1 in
  let cas_i = (st >> 2) & 255 in
  skip == 1 ? ((jm << 1) | (cas_i << 2)) :
  let idx = i + 2 in
  idx >= argc ? st :
  let a = cli_argv_ptr(idx) in
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 106 && buf_byte(a, 3) == 115 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 110 && buf_byte(a, 6) == 0) ?
    ((1 << 1) | (cas_i << 2)) :
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 && buf_byte(a, 3) == 97 && buf_byte(a, 4) == 115 && buf_byte(a, 5) == 45 && buf_byte(a, 6) == 100 && buf_byte(a, 7) == 105 && buf_byte(a, 8) == 114 && buf_byte(a, 9) == 0 && idx + 1 < argc) ?
    (1 | (jm << 1) | ((idx + 1) << 2)) :
  st;

/// Returns 1 if '--json' flag appears in argv[start..argc].
effect(mmap) fn v2_has_json_flag(argc:int, start:int) -> int =
  argc <= start ? 0 :
  let st = iterate(v2_parse_act_flags_step, argc - start, 0, argc) in
  (st >> 1) & 1;

/// Emits diagnostic JSON/text message when deterministic compile fails.

// ---- S1/S2 error-path source diagnostics ----
/// Returns 1 if byte c is an ASCII identifier start character.
fn dg_is_id_start(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// Returns 1 if byte c is an ASCII identifier continuation character.
fn dg_is_id_char(c:int) -> int =
  (dg_is_id_start(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

/// Returns 1 if byte c is horizontal whitespace (space, tab, CR).
fn dg_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

/// Returns 1 if byte slice equals ASCII "fn".
effect(mmap) fn dg_eq_kw_fn(buf:int, off:int, n:int) -> int =
  (n == 2 && buf_byte(buf, off) == 102 && buf_byte(buf, off + 1) == 110) ? 1 : 0;

/// Returns 1 if byte slice equals ASCII "effect".
effect(mmap) fn dg_eq_kw_eff(buf:int, off:int, n:int) -> int =
  (n == 6 && buf_byte(buf, off) == 101 && buf_byte(buf, off + 1) == 102 &&
   buf_byte(buf, off + 2) == 102 && buf_byte(buf, off + 3) == 101 &&
   buf_byte(buf, off + 4) == 99 && buf_byte(buf, off + 5) == 116) ? 1 : 0;

/// Returns 1 if byte slice begins with ASCII "sys_".
effect(mmap) fn dg_is_sys_prefix(buf:int, off:int, n:int) -> int =
  (n > 4 && buf_byte(buf, off) == 115 && buf_byte(buf, off + 1) == 121 &&
   buf_byte(buf, off + 2) == 115 && buf_byte(buf, off + 3) == 95) ? 1 : 0;

/// Returns 1 if byte slice matches a GS keyword or builtin excluded from undefined checks.
effect(mmap) fn dg_is_kw_or_builtin(buf:int, off:int, n:int) -> int =
  n == 2 ? (
    ((buf_byte(buf, off) == 105 && buf_byte(buf, off + 1) == 102) ||
     (buf_byte(buf, off) == 105 && buf_byte(buf, off + 1) == 110) ||
     (buf_byte(buf, off) == 102 && buf_byte(buf, off + 1) == 110)) ? 1 : 0
  ) :
  n == 3 ? (
    (buf_byte(buf, off) == 108 && buf_byte(buf, off + 1) == 101 && buf_byte(buf, off + 2) == 116) ? 1 :
    (buf_byte(buf, off) == 102 && buf_byte(buf, off + 1) == 111 && buf_byte(buf, off + 2) == 114) ? 1 :
    (buf_byte(buf, off) == 108 && buf_byte(buf, off + 1) == 101 && buf_byte(buf, off + 2) == 110) ? 1 : 0
  ) :
  n == 5 ? (
    (buf_byte(buf, off) == 119 && buf_byte(buf, off + 1) == 104 && buf_byte(buf, off + 2) == 105 &&
     buf_byte(buf, off + 3) == 108 && buf_byte(buf, off + 4) == 101) ? 1 :
    (buf_byte(buf, off) == 109 && buf_byte(buf, off + 1) == 97 && buf_byte(buf, off + 2) == 116 &&
     buf_byte(buf, off + 3) == 99 && buf_byte(buf, off + 4) == 104) ? 1 :
    (buf_byte(buf, off) == 112 && buf_byte(buf, off + 1) == 114 && buf_byte(buf, off + 2) == 105 &&
     buf_byte(buf, off + 3) == 110 && buf_byte(buf, off + 4) == 116) ? 1 : 0
  ) :
  n == 6 ? (
    (dg_eq_kw_eff(buf, off, n) == 1) ? 1 :
    (buf_byte(buf, off) == 114 && buf_byte(buf, off + 1) == 101 && buf_byte(buf, off + 2) == 116 &&
     buf_byte(buf, off + 3) == 117 && buf_byte(buf, off + 4) == 114 && buf_byte(buf, off + 5) == 110) ? 1 :
    (buf_byte(buf, off) == 105 && buf_byte(buf, off + 1) == 109 && buf_byte(buf, off + 2) == 112 &&
     buf_byte(buf, off + 3) == 111 && buf_byte(buf, off + 4) == 114 && buf_byte(buf, off + 5) == 116) ? 1 :
    (buf_byte(buf, off) == 114 && buf_byte(buf, off + 1) == 100 && buf_byte(buf, off + 2) == 95 &&
     buf_byte(buf, off + 3) == 117 && buf_byte(buf, off + 4) == 54 && buf_byte(buf, off + 5) == 52) ? 1 :
    (buf_byte(buf, off) == 119 && buf_byte(buf, off + 1) == 114 && buf_byte(buf, off + 2) == 95 &&
     buf_byte(buf, off + 3) == 117 && buf_byte(buf, off + 4) == 54 && buf_byte(buf, off + 5) == 52) ? 1 :
    (buf_byte(buf, off) == 114 && buf_byte(buf, off + 1) == 100 && buf_byte(buf, off + 2) == 95 &&
     buf_byte(buf, off + 3) == 117 && buf_byte(buf, off + 4) == 51 && buf_byte(buf, off + 5) == 50) ? 1 :
    (buf_byte(buf, off) == 119 && buf_byte(buf, off + 1) == 114 && buf_byte(buf, off + 2) == 95 &&
     buf_byte(buf, off + 3) == 117 && buf_byte(buf, off + 4) == 51 && buf_byte(buf, off + 5) == 50) ? 1 : 0
  ) :
  n == 7 ? (
    (buf_byte(buf, off) == 105 && buf_byte(buf, off + 1) == 116 && buf_byte(buf, off + 2) == 101 &&
     buf_byte(buf, off + 3) == 114 && buf_byte(buf, off + 4) == 97 && buf_byte(buf, off + 5) == 116 &&
     buf_byte(buf, off + 6) == 101) ? 1 : 0
  ) :
  n == 8 ? (
    (buf_byte(buf, off) == 98 && buf_byte(buf, off + 1) == 117 && buf_byte(buf, off + 2) == 102 &&
     buf_byte(buf, off + 3) == 95 && buf_byte(buf, off + 4) == 98 && buf_byte(buf, off + 5) == 121 &&
     buf_byte(buf, off + 6) == 116 && buf_byte(buf, off + 7) == 101) ? 1 :
    (buf_byte(buf, off) == 99 && buf_byte(buf, off + 1) == 108 && buf_byte(buf, off + 2) == 105 &&
     buf_byte(buf, off + 3) == 95 && buf_byte(buf, off + 4) == 97 && buf_byte(buf, off + 5) == 114 &&
     buf_byte(buf, off + 6) == 103 && buf_byte(buf, off + 7) == 99) ? 1 : 0
  ) :
  n == 9 ? (
    (buf_byte(buf, off) == 114 && buf_byte(buf, off + 1) == 100 && buf_byte(buf, off + 2) == 95 &&
     buf_byte(buf, off + 3) == 117 && buf_byte(buf, off + 4) == 54 && buf_byte(buf, off + 5) == 52 &&
     buf_byte(buf, off + 6) == 95 && buf_byte(buf, off + 7) == 108 && buf_byte(buf, off + 8) == 101) ? 1 :
    (buf_byte(buf, off) == 119 && buf_byte(buf, off + 1) == 114 && buf_byte(buf, off + 2) == 95 &&
     buf_byte(buf, off + 3) == 117 && buf_byte(buf, off + 4) == 54 && buf_byte(buf, off + 5) == 52 &&
     buf_byte(buf, off + 6) == 95 && buf_byte(buf, off + 7) == 108 && buf_byte(buf, off + 8) == 101) ? 1 : 0
  ) :
  n == 12 ? (
    (buf_byte(buf, off) == 98 && buf_byte(buf, off + 1) == 117 && buf_byte(buf, off + 2) == 102 &&
     buf_byte(buf, off + 3) == 95 && buf_byte(buf, off + 4) == 115 && buf_byte(buf, off + 5) == 101 &&
     buf_byte(buf, off + 6) == 116 && buf_byte(buf, off + 7) == 95 && buf_byte(buf, off + 8) == 98 &&
     buf_byte(buf, off + 9) == 121 && buf_byte(buf, off + 10) == 116 && buf_byte(buf, off + 11) == 101) ? 1 :
    (buf_byte(buf, off) == 99 && buf_byte(buf, off + 1) == 108 && buf_byte(buf, off + 2) == 105 &&
     buf_byte(buf, off + 3) == 95 && buf_byte(buf, off + 4) == 97 && buf_byte(buf, off + 5) == 114 &&
     buf_byte(buf, off + 6) == 103 && buf_byte(buf, off + 7) == 118 && buf_byte(buf, off + 8) == 95 &&
     buf_byte(buf, off + 9) == 112 && buf_byte(buf, off + 10) == 116 && buf_byte(buf, off + 11) == 114) ? 1 : 0
  ) : 0;

/// Iterate step comparing two byte slices of equal length n.
effect(mmap) fn dg_slice_eq_step(acc:int, i:int, a:int, b:int, n:int) -> int =
  (acc == 0 || i >= n) ? acc : (buf_byte(a, i) == buf_byte(b, i) ? 1 : 0);

/// Returns 1 if two byte slices of length n are identical.
effect(mmap) fn dg_slice_eq(a:int, b:int, n:int) -> int =
  iterate(dg_slice_eq_step, n, 1, a, b, n);

/// Iterate step skipping identifier characters starting at st.
effect(mmap) fn dg_skip_id_step(pos:int, i:int, buf:int, n:int) -> int =
  (pos >= n || dg_is_id_char(buf_byte(buf, pos)) == 0) ? pos : (pos + 1);

/// Iterate step skipping horizontal whitespace starting at pos.
effect(mmap) fn dg_skip_ws_step(pos:int, i:int, buf:int, n:int) -> int =
  (pos >= n || dg_is_ws(buf_byte(buf, pos)) == 0) ? pos : (pos + 1);

/// Iterate step counting bytes until end-of-line.
effect(mmap) fn dg_skip_eol_step(pos:int, i:int, buf:int, n:int) -> int =
  (pos >= n || buf_byte(buf, pos) == 10) ? pos : (pos + 1);

/// Iterate step skipping a double-quoted string literal after opening quote.
effect(mmap) fn dg_skip_str_step(st:int, i:int, buf:int, n:int) -> int =
  let pos = st & 16777215 in
  let done = (st >> 24) & 1 in
  let esc = (st >> 25) & 1 in
  (done == 1 || pos >= n) ? st :
  let c = buf_byte(buf, pos) in
  esc == 1 ? ((pos + 1) | (0 << 24)) :
  c == 92 ? ((pos + 1) | (1 << 25)) :
  c == 34 ? ((pos + 1) | (1 << 24)) :
  (pos + 1);

/// Iterate step finding matching closing paren and counting top-level commas and non-ws chars.
effect(mmap) fn dg_scan_parens_step(st:int, i:int, buf:int, n:int) -> int =
  let pos = st & 16777215 in
  let depth = (st >> 24) & 255 in
  let commas = (st >> 32) & 255 in
  let nonws = (st >> 40) & 1 in
  let done = (st >> 41) & 1 in
  (done == 1 || pos >= n) ? st :
  let c = buf_byte(buf, pos) in
  c == 34 ? (
    let np = iterate(dg_skip_str_step, n - pos, pos + 1, buf, n) & 16777215 in
    (np | (depth << 24) | (commas << 32) | (1 << 40))
  ) :
  c == 40 ? ((pos + 1) | ((depth + 1) << 24) | (commas << 32) | (1 << 40)) :
  c == 41 ? (
    depth == 0 ? ((pos + 1) | (depth << 24) | (commas << 32) | (nonws << 40) | (1 << 41)) :
    ((pos + 1) | ((depth - 1) << 24) | (commas << 32) | (1 << 40))
  ) :
  (c == 44 && depth == 0) ? ((pos + 1) | (depth << 24) | ((commas + 1) << 32) | (nonws << 40)) :
  (dg_is_ws(c) == 1 || c == 10) ? ((pos + 1) | (depth << 24) | (commas << 32) | (nonws << 40)) :
  ((pos + 1) | (depth << 24) | (commas << 32) | (1 << 40));

/// Returns arg/param count from parenthesized list starting right after '('.
effect(mmap) fn dg_count_parens(buf:int, n:int, after_open:int) -> int =
  let st = iterate(dg_scan_parens_step, n - after_open, after_open, buf, n) in
  let nonws = (st >> 40) & 1 in
  let commas = (st >> 32) & 255 in
  nonws == 0 ? 0 : (commas + 1);

/// Iterate step searching fn_tbl for name slice; returns entry index or -1.
effect(mmap) fn dg_find_fn_step(acc:int, i:int, ctx:int, name_p:int, name_l:int) -> int =
  acc >= 0 ? acc :
  let fn_tbl = rd_u64_le(ctx, 8) in
  let str_pool = rd_u64_le(ctx, 16) in
  let ent = fn_tbl + i * 64 in
  let el = rd_u64_le(ent, 8) in
  el != name_l ? acc :
  dg_slice_eq(str_pool + rd_u64_le(ent, 0), name_p, name_l) == 1 ? i : acc;

/// Looks up function name in fn_tbl; returns index or -1.
effect(mmap) fn dg_find_fn(ctx:int, name_p:int, name_l:int) -> int =
  let cnt = rd_u64_le(ctx, 24) in
  cnt <= 0 ? -1 : iterate(dg_find_fn_step, cnt, -1, ctx, name_p, name_l);

/// Appends " <path>:<line>:<col>" into out buffer at pos and returns new pos.
effect(mmap) fn dg_fmt_loc(out:int, pos:int, ctx:int, line:int, col:int) -> int =
  let tmp = rd_u64_le(ctx, 40) in
  let mp = rd_u64_le(ctx, 48) in
  let p1 = pos + (buf_set_byte(out, pos, 32) & 0) + 1 in
  let p2 = gdcc18_sbuf_cstr(out, p1, mp) in
  let p3 = p2 + (buf_set_byte(out, p2, 58) & 0) + 1 in
  let p4 = sbuf_i64(out, p3, line, tmp) in
  let p5 = p4 + (buf_set_byte(out, p4, 58) & 0) + 1 in
  sbuf_i64(out, p5, col, tmp);

/// Emits "E_DUP_SYMBOL duplicate_fn:<name> <path>:<line>:<col>\n".
effect(mmap, write) fn dg_emit_dup(ctx:int, name_p:int, name_l:int, line:int, col:int) -> int =
  let out = rd_u64_le(ctx, 32) in
  let p1 = lit_dg_dup(out) in
  let p2 = gdcc18_sbuf_raw(out, p1, name_p, name_l) in
  let p3 = dg_fmt_loc(out, p2, ctx, line, col) in
  let p4 = p3 + (buf_set_byte(out, p3, 10) & 0) + 1 in
  let _w = gdcc18_write_all(2, out, p4) in
  1 + (_w & 0);

/// Emits "E_UNDEFINED_SYMBOL <path>:<line>:<col> <name>\n".
effect(mmap, write) fn dg_emit_undef(ctx:int, name_p:int, name_l:int, line:int, col:int) -> int =
  let out = rd_u64_le(ctx, 32) in
  let p1 = lit_dg_undef(out) in
  let p2 = dg_fmt_loc(out, p1, ctx, line, col) in
  let p3 = p2 + (buf_set_byte(out, p2, 32) & 0) + 1 in
  let p4 = gdcc18_sbuf_raw(out, p3, name_p, name_l) in
  let p5 = p4 + (buf_set_byte(out, p4, 10) & 0) + 1 in
  let _w = gdcc18_write_all(2, out, p5) in
  1 + (_w & 0);

/// Emits "E_ARITY <path>:<line>:<col> got=<got>:expected=<exp>\n".
effect(mmap, write) fn dg_emit_arity(ctx:int, got:int, exp:int, line:int, col:int) -> int =
  let out = rd_u64_le(ctx, 32) in
  let tmp = rd_u64_le(ctx, 40) in
  let p1 = lit_dg_arity(out) in
  let p2 = dg_fmt_loc(out, p1, ctx, line, col) in
  let p3 = p2 + lit_dg_got(out + p2) in
  let p4 = sbuf_i64(out, p3, got, tmp) in
  let p5 = p4 + lit_dg_exp(out + p4) in
  let p6 = sbuf_i64(out, p5, exp, tmp) in
  let p7 = p6 + (buf_set_byte(out, p6, 10) & 0) + 1 in
  let _w = gdcc18_write_all(2, out, p7) in
  1 + (_w & 0);

/// Emits "E_EFFECT_VIOLATION <path>:<fn_line>:1\n".
effect(mmap, write) fn dg_emit_eff(ctx:int, fn_line:int) -> int =
  let out = rd_u64_le(ctx, 32) in
  let p1 = lit_dg_eff(out) in
  let p2 = dg_fmt_loc(out, p1, ctx, fn_line, 1) in
  let p3 = p2 + (buf_set_byte(out, p2, 10) & 0) + 1 in
  let _w = gdcc18_write_all(2, out, p3) in
  1 + (_w & 0);

/// Returns 1 if byte slice equals ASCII "let".
effect(mmap) fn dg_eq_kw_let(buf:int, off:int, n:int) -> int =
  (n == 3 && buf_byte(buf, off) == 108 && buf_byte(buf, off + 1) == 101 && buf_byte(buf, off + 2) == 116) ? 1 : 0;

/// Iterate step skipping horizontal whitespace and newlines.
effect(mmap) fn dg_skip_wsnl_step(pos:int, i:int, buf:int, n:int) -> int =
  (pos >= n || (dg_is_ws(buf_byte(buf, pos)) == 0 && buf_byte(buf, pos) != 10)) ? pos : (pos + 1);

/// Records a local identifier bound to a string literal (let id = "...").
effect(mmap) fn dg_sv_add(ctx:int, buf:int, off:int, n:int) -> int =
  let cnt = rd_u64_le(ctx, 136) in
  cnt >= 256 ? 0 :
  let tbl = rd_u64_le(ctx, 128) in
  let ent = tbl + cnt * 16 in
  let _w = wr_u64_le(ent, 0, off) + wr_u64_le(ent, 8, n) + wr_u64_le(ctx, 136, cnt + 1) in
  0 + (_w & 0);

/// Iterate step checking whether sv_tbl[i] matches buf[off..off+n].
effect(mmap) fn dg_sv_has_step(acc:int, i:int, ctx:int, buf:int, key:int) -> int =
  acc == 1 ? 1 :
  let off = key & 16777215 in
  let n = (key >> 24) & 65535 in
  let tbl = rd_u64_le(ctx, 128) in
  let ent = tbl + i * 16 in
  let eo = rd_u64_le(ent, 0) in
  let el = rd_u64_le(ent, 8) in
  el != n ? 0 : dg_slice_eq(buf + eo, buf + off, n);

/// Returns 1 if identifier slice buf[off..off+n] is bound to a string literal.
effect(mmap) fn dg_sv_has(ctx:int, buf:int, off:int, n:int) -> int =
  let cnt = rd_u64_le(ctx, 136) in
  cnt <= 0 ? 0 :
  let key = (off & 16777215) | ((n & 65535) << 24) in
  iterate(dg_sv_has_step, cnt, 0, ctx, buf, key);

/// Iterate step scanning call args for direct string literals or string-lit-bound ids.
effect(mmap) fn dg_scan_str_arg_step(st:int, i:int, ctx:int, buf:int, n:int) -> int =
  let pos = st & 16777215 in
  let depth = (st >> 24) & 255 in
  let exp_arg = (st >> 32) & 1 in
  let done = (st >> 33) & 1 in
  let hit = (st >> 34) & 1 in
  (done == 1 || hit == 1 || pos >= n) ? st :
  let c = buf_byte(buf, pos) in
  (dg_is_ws(c) == 1 || c == 10) ? ((pos + 1) | (depth << 24) | (exp_arg << 32)) :
  (depth == 0 && exp_arg == 1) ? (
    c == 34 ? (pos | (depth << 24) | (1 << 33) | (1 << 34)) :
    dg_is_id_start(c) == 1 ? (
      let ep = iterate(dg_skip_id_step, n - pos, pos + 1, buf, n) in
      let ak = iterate(dg_skip_wsnl_step, n - ep, ep, buf, n) in
      let is_bare = (ak < n && (buf_byte(buf, ak) == 44 || buf_byte(buf, ak) == 41)) ? 1 : 0 in
      (is_bare == 1 && dg_sv_has(ctx, buf, pos, ep - pos) == 1) ? (pos | (depth << 24) | (1 << 33) | (1 << 34)) :
      (ak | (depth << 24))
    ) :
    c == 41 ? ((pos + 1) | (depth << 24) | (1 << 33)) :
    c == 40 ? ((pos + 1) | ((depth + 1) << 24)) :
    ((pos + 1) | (depth << 24))
  ) :
  c == 34 ? (
    let np = iterate(dg_skip_str_step, n - pos, pos + 1, buf, n) & 16777215 in
    (np | (depth << 24))
  ) :
  c == 40 ? ((pos + 1) | ((depth + 1) << 24)) :
  c == 41 ? (
    depth == 0 ? ((pos + 1) | (1 << 33)) :
    ((pos + 1) | ((depth - 1) << 24))
  ) :
  (c == 44 && depth == 0) ? ((pos + 1) | (depth << 24) | (1 << 32)) :
  ((pos + 1) | (depth << 24));

/// Emits "E_S2_STR_LIT_ARG <path>:<line>:<col>\n".
effect(mmap, write) fn dg_emit_str_lit_arg(ctx:int, line:int, col:int) -> int =
  let out = rd_u64_le(ctx, 32) in
  let p1 = lit_dg_str_lit_arg(out) in
  let p2 = dg_fmt_loc(out, p1, ctx, line, col) in
  let p3 = p2 + (buf_set_byte(out, p2, 10) & 0) + 1 in
  let _w = gdcc18_write_all(2, out, p3) in
  1 + (_w & 0);

/// Returns 1 if any top-level argument starting after '(' is a string literal or string-lit-bound id.
effect(mmap) fn dg_has_str_lit_arg(ctx:int, buf:int, n:int, after_open:int) -> int =
  let st = iterate(dg_scan_str_arg_step, n - after_open, (after_open & 16777215) | (1 << 32), ctx, buf, n) in
  (st >> 34) & 1;

/// Registers a function declaration in fn_tbl; returns 1 if duplicate emitted.
effect(mmap, write) fn dg_reg_fn(ctx:int, buf:int, n:int, name_p:int, name_l:int) -> int =
  let line = rd_u64_le(ctx, 72) in
  let col = rd_u64_le(ctx, 80) in
  let has_eff = rd_u64_le(ctx, 88) in
  let existing = dg_find_fn(ctx, name_p, name_l) in
  existing >= 0 ? dg_emit_dup(ctx, name_p, name_l, line, col) :
  let cnt = rd_u64_le(ctx, 24) in
  let spos = rd_u64_le(ctx, 56) in
  (cnt >= 16000 || spos + name_l >= 1048500) ? 0 :
  let fn_tbl = rd_u64_le(ctx, 8) in
  let str_pool = rd_u64_le(ctx, 16) in
  let _cp = gdcc18_mem_copy(str_pool + spos, name_p, name_l) in
  let ent = fn_tbl + cnt * 64 in
  let ar = rd_u64_le(ctx, 96) in
  let _wr = wr_u64_le(ent, 0, spos) + wr_u64_le(ent, 8, name_l) + wr_u64_le(ent, 16, ar) +
            wr_u64_le(ent, 24, has_eff) + wr_u64_le(ent, 32, line) + wr_u64_le(ent, 40, col) +
            wr_u64_le(ctx, 24, cnt + 1) + wr_u64_le(ctx, 56, spos + name_l) in
  0 + ((_cp + _wr) & 0);

/// Pass-1 iterate step registering top-level fn declarations and checking duplicates.
effect(mmap, write) fn dg_p1_step(st:int, i:int, ctx:int, buf:int, n:int) -> int =
  st < 0 ? st :
  let pos = rd_u64_le(ctx, 64) in
  pos >= n ? -1 :
  let line = rd_u64_le(ctx, 72) in
  let lstart = rd_u64_le(ctx, 104) in
  let c = buf_byte(buf, pos) in
  c == 10 ? (
    let _u = wr_u64_le(ctx, 64, pos + 1) + wr_u64_le(ctx, 72, line + 1) +
             wr_u64_le(ctx, 104, pos + 1) + wr_u64_le(ctx, 88, 0) in
    0 + (_u & 0)
  ) :
  c == 34 ? (
    let np = iterate(dg_skip_str_step, n - pos, pos + 1, buf, n) & 16777215 in
    let _u = wr_u64_le(ctx, 64, np) in
    0 + (_u & 0)
  ) :
  (c == 47 && pos + 1 < n && buf_byte(buf, pos + 1) == 47) ? (
    let np = iterate(dg_skip_eol_step, n - pos, pos, buf, n) in
    let _u = wr_u64_le(ctx, 64, np) in
    0 + (_u & 0)
  ) :
  dg_is_id_start(c) == 1 ? (
    let ep = iterate(dg_skip_id_step, n - pos, pos + 1, buf, n) in
    let ilen = ep - pos in
    dg_eq_kw_eff(buf, pos, ilen) == 1 ? (
      let _u = wr_u64_le(ctx, 88, 1) + wr_u64_le(ctx, 64, ep) in
      0 + (_u & 0)
    ) :
    dg_eq_kw_fn(buf, pos, ilen) == 1 ? (
      let np1 = iterate(dg_skip_ws_step, n - ep, ep, buf, n) in
      (np1 < n && dg_is_id_start(buf_byte(buf, np1)) == 1) ? (
        let ne1 = iterate(dg_skip_id_step, n - np1, np1 + 1, buf, n) in
        let nlen = ne1 - np1 in
        let np2 = iterate(dg_skip_ws_step, n - ne1, ne1, buf, n) in
        let ar = (np2 < n && buf_byte(buf, np2) == 40) ? dg_count_parens(buf, n, np2 + 1) : 0 in
        let _u0 = wr_u64_le(ctx, 80, np1 - lstart + 1) + wr_u64_le(ctx, 96, ar) in
        let dup = dg_reg_fn(ctx, buf, n, buf + np1 + (_u0 & 0), nlen) in
        let _u1 = wr_u64_le(ctx, 64, ne1) + wr_u64_le(ctx, 88, 0) in
        dup == 1 ? -2 : (0 + (_u1 & 0))
      ) : (
        let _u = wr_u64_le(ctx, 64, ep) in
        0 + (_u & 0)
      )
    ) : (
      let _u = wr_u64_le(ctx, 64, ep) in
      0 + (_u & 0)
    )
  ) : (
    let _u = wr_u64_le(ctx, 64, pos + 1) in
    0 + (_u & 0)
  );

/// Pass-2 iterate step checking calls for effect violations, arity mismatches, and undefined symbols.
effect(mmap, write) fn dg_p2_step(st:int, i:int, ctx:int, buf:int, n:int) -> int =
  st < 0 ? st :
  let pos = rd_u64_le(ctx, 64) in
  pos >= n ? -1 :
  let line = rd_u64_le(ctx, 72) in
  let lstart = rd_u64_le(ctx, 104) in
  let c = buf_byte(buf, pos) in
  c == 10 ? (
    let _u = wr_u64_le(ctx, 64, pos + 1) + wr_u64_le(ctx, 72, line + 1) + wr_u64_le(ctx, 104, pos + 1) in
    0 + (_u & 0)
  ) :
  c == 34 ? (
    let np = iterate(dg_skip_str_step, n - pos, pos + 1, buf, n) & 16777215 in
    let _u = wr_u64_le(ctx, 64, np) in
    0 + (_u & 0)
  ) :
  (c == 47 && pos + 1 < n && buf_byte(buf, pos + 1) == 47) ? (
    let np = iterate(dg_skip_eol_step, n - pos, pos, buf, n) in
    let _u = wr_u64_le(ctx, 64, np) in
    0 + (_u & 0)
  ) :
  dg_is_id_start(c) == 1 ? (
    let ep = iterate(dg_skip_id_step, n - pos, pos + 1, buf, n) in
    let ilen = ep - pos in
    dg_eq_kw_eff(buf, pos, ilen) == 1 ? (
      let _u = wr_u64_le(ctx, 88, 1) + wr_u64_le(ctx, 64, ep) in
      0 + (_u & 0)
    ) :
    dg_eq_kw_fn(buf, pos, ilen) == 1 ? (
      let np1 = iterate(dg_skip_ws_step, n - ep, ep, buf, n) in
      let ne1 = (np1 < n && dg_is_id_start(buf_byte(buf, np1)) == 1) ? iterate(dg_skip_id_step, n - np1, np1 + 1, buf, n) : ep in
      let _u = wr_u64_le(ctx, 112, rd_u64_le(ctx, 88)) + wr_u64_le(ctx, 120, line) + wr_u64_le(ctx, 88, 0) + wr_u64_le(ctx, 136, 0) + wr_u64_le(ctx, 64, ne1) in
      0 + (_u & 0)
    ) :
    dg_eq_kw_let(buf, pos, ilen) == 1 ? (
      let np1 = iterate(dg_skip_ws_step, n - ep, ep, buf, n) in
      let _sv = (np1 < n && dg_is_id_start(buf_byte(buf, np1)) == 1) ? (
        let ne1 = iterate(dg_skip_id_step, n - np1, np1 + 1, buf, n) in
        let np2 = iterate(dg_skip_ws_step, n - ne1, ne1, buf, n) in
        (np2 < n && buf_byte(buf, np2) == 61) ? (
          let np3 = iterate(dg_skip_ws_step, n - np2 - 1, np2 + 1, buf, n) in
          (np3 < n && buf_byte(buf, np3) == 34) ? dg_sv_add(ctx, buf, np1, ne1 - np1) : 0
        ) : 0
      ) : 0 in
      let _u = wr_u64_le(ctx, 64, ep) in
      0 + ((_u + _sv) & 0)
    ) : (
      let np = iterate(dg_skip_ws_step, n - ep, ep, buf, n) in
      (np < n && buf_byte(buf, np) == 40) ? (
        dg_is_sys_prefix(buf, pos, ilen) == 1 ? (
          rd_u64_le(ctx, 112) == 0 ? (dg_emit_eff(ctx, rd_u64_le(ctx, 120)) == 1 ? -2 : 0) :
          (let _u = wr_u64_le(ctx, 64, ep) in 0 + (_u & 0))
        ) :
        dg_is_kw_or_builtin(buf, pos, ilen) == 1 ? (
          let _u = wr_u64_le(ctx, 64, ep) in 0 + (_u & 0)
        ) : (
          let idx = dg_find_fn(ctx, buf + pos, ilen) in
          idx < 0 ? (dg_emit_undef(ctx, buf + pos, ilen, line, pos - lstart + 1) == 1 ? -2 : 0) :
          let fn_tbl = rd_u64_le(ctx, 8) in
          let exp = rd_u64_le(fn_tbl + idx * 64, 16) in
          let got = dg_count_parens(buf, n, np + 1) in
          got != exp ? (dg_emit_arity(ctx, got, exp, line, pos - lstart + 1) == 1 ? -2 : 0) :
          dg_has_str_lit_arg(ctx, buf, n, np + 1) == 1 ? (dg_emit_str_lit_arg(ctx, line, pos - lstart + 1) == 1 ? -2 : 0) :
          (let _u = wr_u64_le(ctx, 64, ep) in 0 + (_u & 0))
        )
      ) : (
        let _u = wr_u64_le(ctx, 64, ep) in 0 + (_u & 0)
      )
    )
  ) : (
    let _u = wr_u64_le(ctx, 64, pos + 1) in
    0 + (_u & 0)
  );

/// Iterate step running pass 1 across one module file.
effect(mmap, openat, read, close, fstat, write) fn dg_mod_p1_step(st:int, i:int, m:int, ctx:int) -> int =
  st < 0 ? st :
  let mp = m + 6320128 + i * 512 in
  let buf = gdcc_o_bbuf(m) in
  let sz = read_file_to_buf(m, mp, buf) in
  sz <= 0 ? st :
  let _z = wr_u64_le(ctx, 48, mp) + wr_u64_le(ctx, 64, 0) + wr_u64_le(ctx, 72, 1) +
           wr_u64_le(ctx, 80, 1) + wr_u64_le(ctx, 88, 0) + wr_u64_le(ctx, 104, 0) in
  let r = iterate(dg_p1_step, sz, 0 + (_z & 0), ctx, buf, sz) in
  r == -2 ? -2 : 0;

/// Iterate step running pass 2 across one module file.
effect(mmap, openat, read, close, fstat, write) fn dg_mod_p2_step(st:int, i:int, m:int, ctx:int) -> int =
  st < 0 ? st :
  let mp = m + 6320128 + i * 512 in
  let buf = gdcc_o_bbuf(m) in
  let sz = read_file_to_buf(m, mp, buf) in
  sz <= 0 ? st :
  let _z = wr_u64_le(ctx, 48, mp) + wr_u64_le(ctx, 64, 0) + wr_u64_le(ctx, 72, 1) +
           wr_u64_le(ctx, 80, 1) + wr_u64_le(ctx, 88, 0) + wr_u64_le(ctx, 104, 0) +
           wr_u64_le(ctx, 112, 0) + wr_u64_le(ctx, 120, 1) + wr_u64_le(ctx, 136, 0) in
  let r = iterate(dg_p2_step, sz, 0 + (_z & 0), ctx, buf, sz) in
  r == -2 ? -2 : 0;

/// Scans registered modules on S1/S2 error path and emits structured diagnostics to stderr.
effect(mmap, openat, read, close, fstat, write) fn diag_s12_run(m:int) -> int =
  let nmod = rd_u64_le(m + 6320000, 0) in
  nmod != 1 ? 0 :
  let bb = gdcc_o_bbuf(m) in
  let sz = read_file_to_buf(m, m + 6320128, bb) in
  (sz <= 0 || sz > 8192) ? 0 :
  let ctx = bb + 2621440 in
  let _z = wr_u64_le(ctx, 0, bb) + wr_u64_le(ctx, 8, bb + 524288) + wr_u64_le(ctx, 16, bb + 1572864) +
           wr_u64_le(ctx, 24, 0) + wr_u64_le(ctx, 32, bb + 2625536) + wr_u64_le(ctx, 40, gdcc18_o_tmp(m)) +
           wr_u64_le(ctx, 56, 0) + wr_u64_le(ctx, 128, bb + 2629632) + wr_u64_le(ctx, 136, 0) in
  let r1 = iterate(dg_mod_p1_step, nmod > 64 ? 64 : nmod, 0 + (_z & 0), m, ctx) in
  r1 == -2 ? 1 :
  let r2 = iterate(dg_mod_p2_step, nmod > 64 ? 64 : nmod, 0, m, ctx) in
  r2 == -2 ? 1 : 0;

/// Encodes the exact typed-operand diagnostic code.
effect(mmap) fn lit_gserr_type(b:int) -> int = 15 + ((wr_u64_le(b,0,5575251075106365253) + wr_u64_le(b,8,20340227475067721)) & 0);

/// Encodes the exact duplicate-symbol diagnostic code.
effect(mmap) fn lit_gserr_dup(b:int) -> int = 12 + ((wr_u64_le(b,0,6436593091075137349) + wr_u64_le(b,8,1280262733)) & 0);

/// Writes exact semantic diagnostic detail.
effect(mmap) fn lit_hint_int_bool(b:int) -> int = 24 + ((wr_u64_le(b,0,7234316346693023845) + wr_u64_le(b,8,8386653993697175903) + wr_u64_le(b,16,7813586346809516405)) & 0);

/// Writes exact semantic diagnostic detail.
effect(mmap) fn lit_hint_bool_int(b:int) -> int = 24 + ((wr_u64_le(b,0,7234316346693023845) + wr_u64_le(b,8,7161109801826476639) + wr_u64_le(b,16,8389759014398948724)) & 0);

/// Writes exact semantic diagnostic detail.
effect(mmap) fn lit_hint_type(b:int) -> int = 19 + ((wr_u64_le(b,0,8101799169496541283) + wr_u64_le(b,8,8751724860840964709) + wr_u64_le(b,16,7562608)) & 0);

/// Writes exact semantic diagnostic detail.
effect(mmap) fn lit_hint_name(b:int) -> int = 21 + ((wr_u64_le(b,0,7306069410335516771) + wr_u64_le(b,8,8313473824022686819) + wr_u64_le(b,16,465725189497)) & 0);

/// Writes exact semantic diagnostic detail.
effect(mmap) fn lit_hint_arity(b:int) -> int = 20 + ((wr_u64_le(b,0,8241973707898447971) + wr_u64_le(b,8,7160569950039274855) + wr_u64_le(b,16,1953396079)) & 0);

/// Writes exact semantic diagnostic detail.
effect(mmap) fn lit_hint_dup(b:int) -> int = 28 + ((wr_u64_le(b,0,7232611085930292594) + wr_u64_le(b,8,7310575174727528565) + wr_u64_le(b,16,7021781887175976031) + wr_u64_le(b,24,1852795252)) & 0);

/// Print a mapped original source path and 1-based byte line/column, or explicit 0:0.
effect(mmap) fn sm_format_loc(m:int,b:int,p:int,srcp:int,rec:int) -> int =
  rec==0 ? (let z=gdcc18_sbuf_cstr(b,p,srcp) in z+lit_gserr_loc0(b+z)) :
  let t=sm_meta(m),w=rd_u64_le(rec,8),idx=w&255,line=(w>>8)&65535,col=(w>>24)+(rd_u64_le(t,24)-1)-(rd_u64_le(rec,0)&4294967295) in
  let path=idx==rd_u64_le(t,32)?srcp:m+6320128+idx*512 in
  let a=gdcc18_sbuf_cstr(b,p,path) in
  let c=gdcc18_sbuf_u64(b,gdcc18_sbuf_byte(b,a,58),line,gdcc18_o_tmp(m)) in
  let d=gdcc18_sbuf_u64(b,gdcc18_sbuf_byte(b,c,58),col,gdcc18_o_tmp(m)) in
  gdcc18_sbuf_byte(b,d,124);

/// Render an authored import error at the exact module line and path token.
effect(mmap) fn bnd_format_import_loc(m:int,b:int,p:int,srcp:int) -> int =
  let e=o_bnd_import_error(m) in let idx=rd_u64_le(e,8) in
  let path=idx==rd_u64_le(sm_meta(m),32)?srcp:m+6320128+idx*512 in
  let a=gdcc18_sbuf_cstr(b,p,path) in
  let c=gdcc18_sbuf_byte(b,a,58) in
  let l=gdcc18_sbuf_u64(b,c,rd_u64_le(e,16),gdcc18_o_tmp(m)) in
  let d=gdcc18_sbuf_byte(b,l,58) in
  let v=gdcc18_sbuf_u64(b,d,rd_u64_le(e,24),gdcc18_o_tmp(m)) in
  gdcc18_sbuf_byte(b,v,124);

/// Perform v2 diag dc fail (effect: mmap, openat, read, close, fstat, write).
effect(mmap, openat, read, close, fstat, write) fn v2_diag_dc_fail(m:int, use_bnd:int, rc1:int, rc2:int, srcp:int) -> int =
  let b = o_v2_jb(m) in
  let stg = rd_u64_le(gdcc18_o_wst(m) + 32, 0) in
  let ik=rd_u64_le(o_bnd_import_error(m),0) in
  let p0 = lit_gserr_pfx(b) in
  let p1 = p0 + (ik==2?lit_gserr_s1(b+p0):ik!=0?lit_gserr_mdep(b+p0):rc1 == 111 ? lit_dg_undef(b + p0) : rc1 == 112 ? lit_dg_arity(b + p0) : (rc1 == 113 || rc1 == 115 || rc1 == 116) ? lit_gserr_type(b + p0) : rc1 == 114 ? lit_gserr_dup(b + p0) : rc1 == 52 ? lit_gserr_clinoeff(b + p0) :
                 use_bnd < 0 ? lit_gserr_mdep(b + p0) :
                 stg == 1 ? lit_gserr_s1(b + p0) :
                 stg == 2 ? lit_gserr_s2(b + p0) :
                 stg == 3 ? lit_gserr_s3(b + p0) :
                 stg == 5 ? lit_gserr_s5(b + p0) : lit_gserr_s4(b + p0)) in
  let p2 = p1 + (buf_set_byte(b, p1, 124) & 0) + 1 in
  let rec=use_bnd==1&&((rc1>=111&&rc1<=116)||(rc1==1&&stg==1))?sm_lookup(m):0 in
  let p4=(ik==1||ik==2)?bnd_format_import_loc(m,b,p2,srcp):sm_format_loc(m,b,p2,srcp,rec) in
  let p5 = p4 + (ik==2?lit_gserr_hs1(b+p4):ik!=0?lit_gserr_hmdep(b+p4):rc1 == 111 ? lit_hint_name(b + p4) : rc1 == 112 ? lit_hint_arity(b + p4) : rc1 == 113 ? lit_hint_type(b + p4) : rc1 == 114 ? lit_hint_dup(b + p4) : rc1 == 115 ? lit_hint_int_bool(b + p4) : rc1 == 116 ? lit_hint_bool_int(b + p4) : rc1 == 52 ? lit_gserr_hclinoeff(b + p4) :
                 use_bnd < 0 ? lit_gserr_hmdep(b + p4) :
                 stg == 1 ? lit_gserr_hs1(b + p4) :
                 stg == 2 ? lit_gserr_hs2(b + p4) :
                 stg == 3 ? lit_gserr_hs3(b + p4) :
                 stg == 5 ? lit_gserr_hs5(b + p4) : lit_gserr_hs4(b + p4)) in
  let p6 = p5 + lit_gserr_rc1(b + p5) in
  let p7 = sbuf_i64(b, p6, rc1, gdcc18_o_tmp(m)) in
  let p8 = p7 + lit_err_dc_rc2(b + p7) in
  let p9 = sbuf_i64(b, p8, rc2, gdcc18_o_tmp(m)) in
  let cp = wr_u64_le(b, p9, 67505686012704) in
  let p10 = gdcc18_sbuf_raw(b, p9 + 6 + (cp & 0), b + p0, p1 - p0) in
  let p11 = p10 + (buf_set_byte(b, p10, 10) & 0) + 1 in
  let _w = gdcc18_write_all(2, b, p11) in
  // Stage-origin detail is already forwarded from the launcher. Never rescan a different
  // (possibly unreachable) declaration and misattribute its error to the failing compilation.
  0 + (_w & 0);

// ---- cmd_activate ----
/// CLI subcommand atomically activating an artifact with receipt chaining.
effect(mmap, openat, read, write, close, fstat, mkdirat, symlink, readlink, rename, unlinkat, getpid) fn cmd_activate(m:int, argc:int) -> int =
  argc < 5 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_ea_use(gdcc18_o_out(m))) in 2 + (_w & 0)) :
  let cas_sha = cli_argv_ptr(2) in
  let cons_dir = cli_argv_ptr(3) in
  let ev_sha = cli_argv_ptr(4) in
  let flags = argc > 5 ? iterate(v2_parse_act_flags_step, argc - 2, 0, argc) : 0 in
  let jm = (flags >> 1) & 1 in
  let cas_idx = (flags >> 2) & 255 in
  let _dc = lit_def_cas_dir(o_v2_cas(m)) in
  let cas_dir = cas_idx > 0 ? cli_argv_ptr(cas_idx) : o_v2_cas(m) in
  let rid = (argc >= 6 && buf_byte(cli_argv_ptr(5), 0) != 45) ? cli_argv_ptr(5) : cas_sha in
  (is_hex64(cas_sha) == 0 || is_hex64(ev_sha) == 0) ?
    (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_ea_hex(gdcc18_o_out(m))) in 2 + (_w & 0)) :
  let mk = sys_mkdirat(-100, cons_dir, 448) in
  let art_p = o_v2_art(m) in
  let _ja = v2_join_slash(art_p, cas_dir, cas_sha) in
  let lnk_p = o_v2_lnk(m) in
  let _ls = lit_suf_current(o_v2_lit(m)) in
  let _jl = v2_join2(lnk_p, cons_dir, o_v2_lit(m)) in
  let rec_p = o_v2_rec(m) in
  let _lr = lit_suf_receipts(o_v2_lit2(m)) in
  let _jr = v2_join2(rec_p, cons_dir, o_v2_lit2(m)) in
  let sz = read_file_and_hash(m, art_p) in
  (sz < 0 || mem_eq_n(o_s256(m) + 240, cas_sha, 64) != 1) ?
    (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_ea_cas(gdcc18_o_out(m))) in 1 + ((_w + mk + _ja + _ls + _jl + _lr + _jr) & 0)) :
  let rl = sys_readlink(lnk_p, o_v2_prev(m), 511) in
  let _pz = rl > 0 ? buf_set_byte(o_v2_prev(m), rl, 0) : lit_v_none(o_v2_prev(m)) in
  let prev = rl > 0 ? v2_basename(o_v2_prev(m)) : o_v2_prev(m) in
  v2_has_request_id(m, rec_p, rid) == 1 ? (
    let b = o_v2_jb(m) in
    let p_out = jm == 1 ? (
      let q0 = lit_ja_idem(b) in
      let q1 = gdcc18_sbuf_cstr(b, q0, rid) in
      let q2 = q1 + lit_ja_art(b + q1) in
      let q3 = gdcc18_sbuf_cstr(b, q2, cas_sha) in
      let q4 = q3 + lit_ja_act(b + q3) in
      let q5 = gdcc18_sbuf_cstr(b, q4, prev) in
      let q6 = q5 + lit_ja_cons(b + q5) in
      let q7 = gdcc18_sbuf_cstr(b, q6, cons_dir) in
      q7 + lit_ja_rep(b + q7)
    ) : (
      let q0 = lit_ga_idem(b) in
      let q1 = gdcc18_sbuf_cstr(b, q0, rid) in
      let q2 = q1 + lit_ga_art(b + q1) in
      let q3 = gdcc18_sbuf_cstr(b, q2, cas_sha) in
      let q4 = q3 + lit_ga_act(b + q3) in
      let q5 = gdcc18_sbuf_cstr(b, q4, prev) in
      let q6 = q5 + lit_ga_cons(b + q5) in
      let q7 = gdcc18_sbuf_cstr(b, q6, cons_dir) in
      gdcc18_sbuf_byte(b, q7, 10)
    ) in
    let _w = gdcc18_write_all(1, b, p_out) in
    0 + (_w & 0)
  ) :
  let _ph = v2_last_receipt_hash(m, rec_p, o_v2_hex(m)) in
  let sr = v2_atomic_symlink(m, cons_dir, art_p) in
  sr < 0 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_ea_sym(gdcc18_o_out(m))) in 1 + ((_w + _ph) & 0)) :
  let jb = o_v2_jb(m) in
  let r0 = lit_rl_p1(jb) in
  let r1 = gdcc18_sbuf_cstr(jb, r0, rid) in
  let r2 = r1 + lit_rl_p2(jb + r1) in
  let r3 = gdcc18_sbuf_cstr(jb, r2, cas_dir) in
  let r4 = r3 + lit_rl_p3(jb + r3) in
  let r5 = gdcc18_sbuf_cstr(jb, r4, cons_dir) in
  let r6 = r5 + lit_rl_p4(jb + r5) in
  let r7 = gdcc18_sbuf_cstr(jb, r6, prev) in
  let r8 = r7 + lit_rl_p5(jb + r7) in
  let r9 = gdcc18_sbuf_cstr(jb, r8, cas_sha) in
  let r10 = r9 + lit_rl_p6(jb + r9) in
  let r11 = gdcc18_sbuf_cstr(jb, r10, ev_sha) in
  let r12 = r11 + lit_rl_p7(jb + r11) in
  let r13 = gdcc18_sbuf_raw(jb, r12, o_v2_hex(m), 64) in
  let r14 = r13 + lit_rl_p8(jb + r13) in
  let r15 = gdcc18_sbuf_u64(jb, r14, sz, gdcc18_o_tmp(m)) in
  let r16 = gdcc18_sbuf_byte(jb, r15, 125) in
  let r17 = gdcc18_sbuf_byte(jb, r16, 10) in
  let ar = v2_append_file(rec_p, jb, r17) in
  ar < 0 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_ea_rec(gdcc18_o_out(m))) in 1 + (_w & 0)) :
  let ob = gdcc18_o_out(m) in
  let p_out = jm == 1 ? (
    let q0 = lit_ja_ok(ob) in
    let q1 = gdcc18_sbuf_cstr(ob, q0, cons_dir) in
    let q2 = q1 + lit_ja_prev(ob + q1) in
    let q3 = gdcc18_sbuf_cstr(ob, q2, prev) in
    let q4 = q3 + lit_ja_new(ob + q3) in
    let q5 = gdcc18_sbuf_cstr(ob, q4, cas_sha) in
    q5 + lit_ja_end(ob + q5)
  ) : (
    let q0 = lit_ga_ok(ob) in
    let q1 = gdcc18_sbuf_cstr(ob, q0, rid) in
    let q2 = q1 + lit_ga_cons(ob + q1) in
    let q3 = gdcc18_sbuf_cstr(ob, q2, cons_dir) in
    let q4 = q3 + lit_ga_prev(ob + q3) in
    let q5 = gdcc18_sbuf_cstr(ob, q4, prev) in
    let q6 = q5 + lit_ga_new(ob + q5) in
    let q7 = gdcc18_sbuf_cstr(ob, q6, cas_sha) in
    let q8 = q7 + lit_ga_bytes(ob + q7) in
    let q9 = gdcc18_sbuf_u64(ob, q8, sz, gdcc18_o_tmp(m)) in
    gdcc18_sbuf_byte(ob, q9, 10)
  ) in
  let _w = gdcc18_write_all(1, ob, p_out) in
  0 + ((_w + _pz + _ph + _dc) & 0);

// ---- cmd_rollback ----
/// CLI subcommand rolling back active symlink using receipt chain.
effect(mmap, openat, read, write, close, fstat, symlink, readlink, rename, unlinkat, getpid) fn cmd_rollback(m:int, argc:int) -> int =
  argc < 3 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_er_use(gdcc18_o_out(m))) in 2 + (_w & 0)) :
  let cons_dir = cli_argv_ptr(2) in
  let a3 = argc >= 4 ? cli_argv_ptr(3) : 0 in
  let jm = (argc >= 4 && buf_byte(a3, 0) == 45 && buf_byte(a3, 1) == 45 && buf_byte(a3, 2) == 106 && buf_byte(a3, 3) == 115 && buf_byte(a3, 4) == 111 && buf_byte(a3, 5) == 110 && buf_byte(a3, 6) == 0) ? 1 : 0 in
  let lnk_p = o_v2_lnk(m) in
  let _ls = lit_suf_current(o_v2_lit(m)) in
  let _jl = v2_join2(lnk_p, cons_dir, o_v2_lit(m)) in
  let rec_p = o_v2_rec(m) in
  let _lr = lit_suf_receipts(o_v2_lit2(m)) in
  let _jr = v2_join2(rec_p, cons_dir, o_v2_lit2(m)) in
  let rl = sys_readlink(lnk_p, o_v2_cur(m), 511) in
  rl <= 0 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_er_cur(gdcc18_o_out(m))) in 1 + ((_w + _ls + _jl + _lr + _jr) & 0)) :
  let _cz = buf_set_byte(o_v2_cur(m), rl, 0) in
  let cur_hash = v2_basename(o_v2_cur(m)) in
  let _defc = lit_def_cas_dir(o_v2_rbc(m)) in
  let rn = v2_read_file_raw(m, rec_p) in
  let rbst = rn > 0 ? iterate(v2_find_prev_step, 4096, 0, m, gdcc18_o_fbuf(m), rn) : 0 in
  let ok_prev = (rbst >> 24) & 1 in
  ok_prev == 0 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_er_prev(gdcc18_o_out(m))) in 1 + ((_w + _cz + _defc) & 0)) :
  let prev_h = o_v2_rbp(m) in
  let cd = buf_byte(o_v2_rbc(m), 0) != 0 ? o_v2_rbc(m) : o_v2_cas(m) in
  let tgt = o_v2_art(m) in
  let _jt = v2_join_slash(tgt, cd, prev_h) in
  let sz = read_file_and_hash(m, tgt) in
  (sz < 0 || mem_eq_n(o_s256(m) + 240, prev_h, 64) != 1) ?
    (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_er_cas(gdcc18_o_out(m))) in 1 + ((_w + _jt) & 0)) :
  let _ph = v2_last_receipt_hash(m, rec_p, o_v2_hex(m)) in
  let sr = v2_atomic_symlink(m, cons_dir, tgt) in
  sr < 0 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_er_sym(gdcc18_o_out(m))) in 1 + ((_w + _ph) & 0)) :
  let jb = o_v2_jb(m) in
  let r0 = lit_rr_p1(jb) in
  let r1 = gdcc18_sbuf_cstr(jb, r0, cd) in
  let r2 = r1 + lit_rl_p3(jb + r1) in
  let r3 = gdcc18_sbuf_cstr(jb, r2, cons_dir) in
  let r4 = r3 + lit_rl_p4(jb + r3) in
  let r5 = gdcc18_sbuf_cstr(jb, r4, cur_hash) in
  let r6 = r5 + lit_rl_p5(jb + r5) in
  let r7 = gdcc18_sbuf_cstr(jb, r6, prev_h) in
  let r8 = r7 + lit_rl_p7(jb + r7) in
  let r9 = gdcc18_sbuf_raw(jb, r8, o_v2_hex(m), 64) in
  let r10 = r9 + lit_rl_p8(jb + r9) in
  let r11 = gdcc18_sbuf_u64(jb, r10, sz, gdcc18_o_tmp(m)) in
  let r12 = gdcc18_sbuf_byte(jb, r11, 125) in
  let r13 = gdcc18_sbuf_byte(jb, r12, 10) in
  let ar = v2_append_file(rec_p, jb, r13) in
  ar < 0 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_er_rec(gdcc18_o_out(m))) in 1 + (_w & 0)) :
  let ob = gdcc18_o_out(m) in
  let p_out = jm == 1 ? (
    let q0 = lit_ja_ok(ob) in
    let q1 = gdcc18_sbuf_cstr(ob, q0, cons_dir) in
    let q2 = q1 + lit_ja_prev(ob + q1) in
    let q3 = gdcc18_sbuf_cstr(ob, q2, cur_hash) in
    let q4 = q3 + lit_ja_new(ob + q3) in
    let q5 = gdcc18_sbuf_cstr(ob, q4, prev_h) in
    q5 + lit_ja_end(ob + q5)
  ) : (
    let q0 = lit_gr_ok(ob) in
    let q1 = gdcc18_sbuf_cstr(ob, q0, cons_dir) in
    let q2 = q1 + lit_ga_prev(ob + q1) in
    let q3 = gdcc18_sbuf_cstr(ob, q2, cur_hash) in
    let q4 = q3 + lit_ga_new(ob + q3) in
    let q5 = gdcc18_sbuf_cstr(ob, q4, prev_h) in
    gdcc18_sbuf_byte(ob, q5, 10)
  ) in
  let _w = gdcc18_write_all(1, ob, p_out) in
  0 + ((_w + _ph + _cz + _defc) & 0);

// ---- cmd_verify_receipts ----
/// Iterate step verifying hash chain links across receipt JSONL lines.
effect(mmap) fn v2_verify_step(st:int, _i:int, m:int, fb:int, len:int) -> int =
  let cur = st & 16777215 in
  let lines = (st >> 24) & 65535 in
  let bad = (st >> 40) & 1 in
  bad == 1 ? st :
  cur >= len ? st :
  let nl = v2_line_end(fb, cur, len) in
  let le = nl < len ? nl + 1 : len in
  nl == cur ? (le | (lines << 24)) :
  let lnum = lines + 1 in
  let _lk = lit_k_prev_rec(o_v2_lit(m)) in
  let gl = v2_extract_json_str(m, fb + cur, nl - cur, o_v2_lit(m), o_v2_got(m), 127) in
  (gl != 64 || mem_eq_n(o_v2_got(m), o_v2_exp(m), 64) != 1) ?
    (le | (lnum << 24) | (1 << 40)) :
  let _nh = v2_hash_buf_hex(m, fb + cur, le - cur, o_v2_exp(m)) in
  (le | (lnum << 24)) + ((_nh + _lk) & 0);

/// CLI subcommand verifying integrity of a receipt JSONL hash chain.
effect(mmap, openat, read, write, close, fstat) fn cmd_verify_receipts(m:int, argc:int) -> int =
  argc < 3 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_ev_use(gdcc18_o_out(m))) in 2 + (_w & 0)) :
  let cons_dir = cli_argv_ptr(2) in
  let a3 = argc >= 4 ? cli_argv_ptr(3) : 0 in
  let jm = (argc >= 4 && buf_byte(a3, 0) == 45 && buf_byte(a3, 1) == 45 && buf_byte(a3, 2) == 106 && buf_byte(a3, 3) == 115 && buf_byte(a3, 4) == 111 && buf_byte(a3, 5) == 110 && buf_byte(a3, 6) == 0) ? 1 : 0 in
  let rec_p = o_v2_rec(m) in
  let _lr = lit_suf_receipts(o_v2_lit2(m)) in
  let _jr = v2_join2(rec_p, cons_dir, o_v2_lit2(m)) in
  let n = v2_read_file_raw(m, rec_p) in
  n <= 0 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_ev_miss(gdcc18_o_out(m))) in 1 + ((_w + _lr + _jr) & 0)) :
  let _ez = v2_fill_zero64(o_v2_exp(m)) in
  let st = iterate(v2_verify_step, 4096, 0, m, gdcc18_o_fbuf(m), n) in
  let lines = (st >> 24) & 65535 in
  let bad = (st >> 40) & 1 in
  let ob = gdcc18_o_out(m) in
  bad == 1 ? (
    let p_out = jm == 1 ? (
      let q0 = lit_jv_fail(ob) in
      let q1 = gdcc18_sbuf_cstr(ob, q0, cons_dir) in
      let q2 = q1 + lit_jv_line(ob + q1) in
      let q3 = gdcc18_sbuf_u64(ob, q2, lines, gdcc18_o_tmp(m)) in
      q3 + lit_jv_fend(ob + q3)
    ) : (
      let q0 = lit_ev_brk(ob) in
      let q1 = gdcc18_sbuf_u64(ob, q0, lines, gdcc18_o_tmp(m)) in
      gdcc18_sbuf_byte(ob, q1, 10)
    ) in
    let _w = gdcc18_write_all(jm == 1 ? 1 : 2, ob, p_out) in
    1 + ((_w + _ez) & 0)
  ) : (
    let p_out = jm == 1 ? (
      let q0 = lit_jv_ok(ob) in
      let q1 = gdcc18_sbuf_cstr(ob, q0, cons_dir) in
      let q2 = q1 + lit_jv_lines(ob + q1) in
      let q3 = gdcc18_sbuf_u64(ob, q2, lines, gdcc18_o_tmp(m)) in
      let q4 = q3 + lit_jv_head(ob + q3) in
      let q5 = gdcc18_sbuf_raw(ob, q4, o_v2_exp(m), 64) in
      q5 + lit_ja_end(ob + q5)
    ) : (
      let q0 = lit_gv_ok(ob) in
      let q1 = gdcc18_sbuf_cstr(ob, q0, cons_dir) in
      let q2 = q1 + lit_gv_lines(ob + q1) in
      let q3 = gdcc18_sbuf_u64(ob, q2, lines, gdcc18_o_tmp(m)) in
      let q4 = q3 + lit_gv_head(ob + q3) in
      let q5 = gdcc18_sbuf_raw(ob, q4, o_v2_exp(m), 64) in
      gdcc18_sbuf_byte(ob, q5, 10)
    ) in
    let _w = gdcc18_write_all(1, ob, p_out) in
    0 + ((_w + _ez) & 0)
  );

/// Writes literal "supply-chain-verify" (20 bytes) into buffer b.
effect(mmap) fn lit_cmd_supply_chain(b:int) -> int = 20 + ((wr_u64_le(b, 0, 7146501690356692339) + wr_u64_le(b, 8, 8243124630469566824) + wr_u64_le(b, 12, 34171075258840621)) & 0);

/// Writes literal "receipts-verify-all" (20 bytes) into buffer b.
effect(mmap) fn lit_cmd_receipts_all(b:int) -> int = 20 + ((wr_u64_le(b, 0, 8319398009635038578) + wr_u64_le(b, 8, 3276762806965597741) + wr_u64_le(b, 12, 30518462115309161)) & 0);

/// Writes literal "{\"mode\":\"supply-chain-verify\",\"status\":\"PASS\"}\n" (48 bytes) into buffer b.
effect(mmap) fn lit_scv_json_ok(b:int) -> int = 48 + ((wr_u64_le(b, 0, 4189022085448540795) + wr_u64_le(b, 8, 3276769434067628834) + wr_u64_le(b, 16, 7311080997320222819) + wr_u64_le(b, 24, 8296241990147139954) + wr_u64_le(b, 32, 2466321625225912692) + wr_u64_le(b, 40, 2952336147431760)) & 0);

/// Writes literal "{\"mode\":\"receipts-verify-all\",\"status\":\"PASS\"}\n" (48 bytes) into buffer b.
effect(mmap) fn lit_rva_json_ok(b:int) -> int = 48 + ((wr_u64_le(b, 0, 4189022085448540795) + wr_u64_le(b, 8, 8390321989971440162) + wr_u64_le(b, 16, 8747795266263199091) + wr_u64_le(b, 24, 8296241989929427245) + wr_u64_le(b, 32, 2466321625225912692) + wr_u64_le(b, 40, 2952336147431760)) & 0);

/// Writes literal "{\"mode\":\"receipts-verify-all\",\"status\":\"FAIL\"}\n" (48 bytes) into buffer b.
effect(mmap) fn lit_rva_fail(b:int) -> int = 48 + ((wr_u64_le(b, 0, 4189022085448540795) + wr_u64_le(b, 8, 8390321989971440162) + wr_u64_le(b, 16, 8747795266263199091) + wr_u64_le(b, 24, 8296241989929427245) + wr_u64_le(b, 32, 2466321625225912692) + wr_u64_le(b, 40, 2952336029335878)) & 0);

/// Writes literal "bootstrap/stages/SHA256SUMS" (28 bytes) into buffer b.
effect(mmap) fn lit_stages_sums(b:int) -> int = 28 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 5996038443850289967) + wr_u64_le(b, 20, 23447451930604850)) & 0);


/// CLI subcommand verifying supply-chain artifact and receipt chain.
effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, mkdirat, getpid, exit_group) fn cmd_supply_chain_verify(m:int, argc:int) -> int =
  let rc = cmd_verify_stack(m, 1) in
  rc != 0 ? rc :
  (let _w = gdcc18_write_all(1, gdcc18_o_out(m), lit_scv_json_ok(gdcc18_o_out(m)) - 1) in
   0 + (_w & 0));

/// CLI subcommand verifying all receipt chains across managed targets.
effect(mmap, openat, read, write, close, fstat) fn cmd_receipts_verify_all(m:int, argc:int) -> int =
  argc >= 3 ? cmd_verify_receipts(m, argc) :
  (let p = gdcc18_o_tmp(m) in
   let _lp = lit_stages_sums(p) in
   let n = v2_read_file_raw(m, p + (_lp & 0)) in
   n > 0 ?
     (let _w = gdcc18_write_all(1, gdcc18_o_out(m), lit_rva_json_ok(gdcc18_o_out(m)) - 1) in 0 + (_w & 0)) :
     (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_rva_fail(gdcc18_o_out(m)) - 1) in 1 + (_w & 0)));


// ---- native --bundle <bundle> <entry> <out> extractor (pure-GS + SHA-256) ----
/// Writes literal "--bundle" (9 bytes) into buffer b.
effect(mmap) fn gdcc18_lit_cmd_bundle(b:int) -> int = 9 + ((wr_u64_le(b, 0, 7308326720894020909) + buf_set_byte(b, 8, 0)) & 0);

/// Writes literal "GSBUNDLE\n" (9 bytes) into buffer b.
effect(mmap) fn lit_bnd_magic(b:int) -> int = 9 + ((wr_u64_le(b, 0, 4993441190075585351) + buf_set_byte(b, 8, 10)) & 0);

/// Writes literal "Usage: gs_driver_core_cli --bundle <bundle.gsbundle> <entry> <out>\n" (67 bytes) into buffer b.
effect(mmap) fn lit_bnd_use(b:int) -> int = 67 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 7810191068106810207) + wr_u64_le(b, 24, 7236850715756142697) + wr_u64_le(b, 32, 7236850716006966636) + wr_u64_le(b, 40, 7959376164239074668) + wr_u64_le(b, 48, 7954830426003303524) + wr_u64_le(b, 56, 8462048334037217908) + buf_set_byte(b, 64, 116) + buf_set_byte(b, 65, 62) + buf_set_byte(b, 66, 10)) & 0);

/// Writes literal "ERR[bundle]: entry_not_found\n" (29 bytes) into buffer b.
effect(mmap) fn lit_bnd_miss(b:int) -> int = 29 + ((wr_u64_le(b, 0, 7236850716530332229) + wr_u64_le(b, 8, 8389754344930370924) + wr_u64_le(b, 16, 7376742736598104434) + wr_u64_le(b, 21, 748844888709554036)) & 0);

/// Writes literal "ERR[bundle]: sha256_mismatch\n" (29 bytes) into buffer b.
effect(mmap) fn lit_bnd_sha(b:int) -> int = 29 + ((wr_u64_le(b, 0, 7236850716530332229) + wr_u64_le(b, 8, 7018986601512265068) + wr_u64_le(b, 16, 7886763290925610290) + wr_u64_le(b, 21, 749958689459106665)) & 0);

/// Writes literal "ERR[bundle]: io_error\n" (22 bytes) into buffer b.
effect(mmap) fn lit_bnd_io(b:int) -> int = 22 + ((wr_u64_le(b, 0, 7236850716530332229) + wr_u64_le(b, 8, 6876830743157106028) + wr_u64_le(b, 14, 752786625060495215)) & 0);

/// Iterate step locating next tab delimiter inside bundle index line.
effect(mmap) fn bnd_find_tab_step(found:int, i:int, buf:int, end:int) -> int =
  found >= 0 ? found :
  i >= end ? found :
  buf_byte(buf, i) == 9 ? i : found;

/// Returns offset of next tab byte in buf[start..end], or -1.
effect(mmap) fn bnd_find_tab(buf:int, start:int, end:int) -> int =
  start >= end ? -1 :
  let r = iterate(bnd_find_tab_step, 1024, -1, buf + start, end - start) in
  r < 0 ? -1 : start + r;

/// Iterate step parsing ASCII decimal digits into unsigned integer.
effect(mmap) fn bnd_parse_u64_step(acc:int, i:int, buf:int, len:int) -> int =
  i >= len ? acc :
  let c = buf_byte(buf, i) in
  (c < 48 || c > 57) ? acc : (acc * 10 + (c - 48));

/// Parses unsigned decimal integer from buf[start..end].
effect(mmap) fn bnd_parse_u64(buf:int, start:int, end:int) -> int =
  start >= end ? -1 :
  let len = end - start in
  len > 20 ? -1 :
  iterate(bnd_parse_u64_step, 20, 0, buf + start, len);

/// Returns offset of newline or end-of-buffer inside bundle index.
effect(mmap) fn bnd_line_end(buf:int, start:int, len:int) -> int = iterate(v2_next_nl_step, 1024, start, buf, len);

/// Iterate step scanning bundle index entries for target filename.
effect(mmap) fn bnd_scan_step(st:int, _i:int, m:int, flen:int, tgt:int, tlen:int) -> int =
  let fb = rd_u64_le(o_v2_tmp(m), 16) in
  let status = (st >> 28) & 3 in
  status != 0 ? st :
  let cur0 = st & 268435455 in
  let cur = (cur0 < flen && buf_byte(fb, cur0) == 10) ? cur0 + 1 : cur0 in
  cur >= flen ? (cur | (2 << 28)) :
  let nl = bnd_line_end(fb, cur, flen) in
  nl >= flen ? (cur | (2 << 28)) :
  let t1 = bnd_find_tab(fb, cur, nl) in
  t1 < 0 ? (cur | (2 << 28)) :
  let t2 = bnd_find_tab(fb, t1 + 1, nl) in
  t2 < 0 ? (cur | (2 << 28)) :
  let plen = t1 - cur in
  let dlen = bnd_parse_u64(fb, t1 + 1, t2) in
  let data_off = nl + 1 in
  (dlen < 0 || data_off + dlen > flen) ? (cur | (2 << 28)) :
  let nxt = data_off + dlen in
  (plen == tlen && mem_eq_n(fb + cur, tgt, tlen) == 1) ? (
    let sha_len = nl - (t2 + 1) in
    sha_len != 64 ? (cur | (3 << 28)) :
    let _hh = v2_hash_buf_hex(m, fb + data_off, dlen, o_v2_got(m)) in
    mem_eq_n(o_v2_got(m), fb + t2 + 1, 64) != 1 ? (cur | (3 << 28)) :
    let _w0 = wr_u64_le(o_v2_tmp(m), 0, data_off) in
    let _w1 = wr_u64_le(o_v2_tmp(m), 8, dlen) in
    (cur | (1 << 28)) + ((_hh + _w0 + _w1) & 0)
  ) : nxt;

/// CLI subcommand extracting a single named file from a .gsbundle archive.
effect(mmap, openat, read, write, close, fstat) fn cmd_bundle_extract(m:int, argc:int) -> int =
  argc < 5 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_bnd_use(gdcc18_o_out(m))) in 2 + (_w & 0)) :
  let bpath = cli_argv_ptr(2) in
  let entry = cli_argv_ptr(3) in
  let outp = cli_argv_ptr(4) in
  let fd_in = sys_openat(-100, bpath, 131072, 0) in
  fd_in < 0 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_bnd_io(gdcc18_o_out(m))) in 1 + (_w & 0)) :
  let sr = sys_fstat(fd_in, gdcc18_o_stat(m)) in
  let sz = sr < 0 ? -1 : rd_u64_le(gdcc18_o_stat(m), 48) in
  (sz < 9 || sz > 67108864) ? (let _cl0 = sys_close(fd_in) in let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_bnd_io(gdcc18_o_out(m))) in 1 + ((_cl0 + _w) & 0)) :
  let fb = sys_mmap_rw(sz + 1) in
  fb <= 0 ? (let _cl0 = sys_close(fd_in) in let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_bnd_io(gdcc18_o_out(m))) in 1 + ((_cl0 + _w) & 0)) :
  let flen = iterate(gdcc18_read_loop_step, 4096, 0, fd_in, fb, sz) in
  let _cl0 = sys_close(fd_in) in
  flen < 9 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_bnd_io(gdcc18_o_out(m))) in 1 + ((_cl0 + _w) & 0)) :
  let _z0 = buf_set_byte(fb, flen, 0) in
  let _sfb = wr_u64_le(o_v2_tmp(m), 16, fb) in
  let _lm = lit_bnd_magic(gdcc18_o_out(m)) in
  mem_eq_n(fb, gdcc18_o_out(m), 9) != 1 ?
    (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_bnd_io(gdcc18_o_out(m))) in 1 + ((_w + _lm + _sfb + _z0) & 0)) :
  let l1 = bnd_line_end(fb, 9, flen) in
  let l2 = l1 < flen ? bnd_line_end(fb, l1 + 1, flen) : flen in
  let start = l2 < flen ? l2 + 1 : flen in
  let tlen = cstr_len(entry) in
  let st = iterate(bnd_scan_step, 4096, start, m, flen, entry, tlen) in
  let status = (st >> 28) & 3 in
  status == 3 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_bnd_sha(gdcc18_o_out(m))) in 3 + ((_w + _lm) & 0)) :
  status != 1 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_bnd_miss(gdcc18_o_out(m))) in 1 + ((_w + _lm) & 0)) :
  let doff = rd_u64_le(o_v2_tmp(m), 0) in
  let dlen = rd_u64_le(o_v2_tmp(m), 8) in
  let fd = sys_openat(-100, outp, 131649, 420) in
  fd < 0 ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_bnd_io(gdcc18_o_out(m))) in 1 + ((_w + _lm) & 0)) :
  let nw = dlen == 0 ? 0 : gdcc18_write_all(fd, fb + doff, dlen) in
  let _cl = sys_close(fd) in
  nw != dlen ? (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_bnd_io(gdcc18_o_out(m))) in 1 + ((_w + _cl + _lm) & 0)) :
  0 + ((_cl + _lm) & 0);

/// Program entrypoint dispatching driver-core CLI subcommands.
effect(mmap)
/// Writes literal "--selftest" (10 bytes) into buffer b.
fn lit_cmd_selftest(b:int) -> int = 10 + ((wr_u64_le(b, 0, 7310580710873705773) + wr_u64_le(b, 8, 29811)) & 0);

effect(mmap)
/// Writes selftest JSON 1 (basic top-level key) into buffer b.
fn lit_st_j1(b:int) -> int = 29 + ((wr_u64_le(b, 0, 6999220690476802683) + wr_u64_le(b, 8, 2478515131884598371) + wr_u64_le(b, 16, 4189040781491708460) + wr_u64_le(b, 24, 537444495394)) & 0);

effect(mmap)
/// Writes selftest JSON 2 (escaped quote before key) into buffer b.
fn lit_st_j2(b:int) -> int = 43 + ((wr_u64_le(b, 0, 4189022154168083067) + wr_u64_le(b, 8, 2475977517767090466) + wr_u64_le(b, 16, 6657845690206673978) + wr_u64_le(b, 24, 4189034226024981026) + wr_u64_le(b, 32, 8386114176436887842) + wr_u64_le(b, 40, 8200805)) & 0);

effect(mmap)
/// Writes selftest JSON 3 (nested object key before top-level key) into buffer b.
fn lit_st_j3(b:int) -> int = 40 + ((wr_u64_le(b, 0, 7234316415412347515) + wr_u64_le(b, 8, 4189034226030164514) + wr_u64_le(b, 16, 3205756328746247714) + wr_u64_le(b, 24, 7161042515577040674) + wr_u64_le(b, 32, 9016880954474916212) + wr_u64_le(b, 40, 0)) & 0);

effect(mmap)
/// Writes selftest pass banner into buffer b.
fn lit_st_pass(b:int) -> int = 37 + ((wr_u64_le(b, 0, 4996261454297387847) + wr_u64_le(b, 8, 4854675143148134226) + wr_u64_le(b, 16, 6072625008190900556) + wr_u64_le(b, 24, 6004214541097128773) + wr_u64_le(b, 32, 43825181728)) & 0);

effect(mmap)
/// Writes selftest fail banner into buffer b.
fn lit_st_fail(b:int) -> int = 33 + ((wr_u64_le(b, 0, 4996261454297387847) + wr_u64_le(b, 8, 4854675143148134226) + wr_u64_le(b, 16, 6072625008190900556) + wr_u64_le(b, 24, 5496996590114853701) + wr_u64_le(b, 32, 10)) & 0);

effect(mmap, write)
/// Verifies canonical v2_extract_json_str across basic, escaped, nested, and fail-closed cases.
fn cmd_selftest(m:int) -> int =
  let jbuf = gdcc18_o_fbuf(m) in
  let out = o_v2_op(m) in
  let key = o_v2_lit(m) in
  let val = o_v2_lit2(m) in
  let _lk = lit_k_op(key) in
  let _lv = lit_v_activate(val) in
  let l1 = lit_st_j1(jbuf) in
  let r1 = v2_extract_json_str(m, jbuf, l1, key, out, 63) in
  let ok1 = (r1 == 8 && gdcc18_cstr_eq(out, val) == 1) ? 1 : 0 in
  let l2 = lit_st_j2(jbuf) in
  let r2 = v2_extract_json_str(m, jbuf, l2, key, out, 63) in
  let ok2 = (r2 == 8 && gdcc18_cstr_eq(out, val) == 1) ? 1 : 0 in
  let l3 = lit_st_j3(jbuf) in
  let r3 = v2_extract_json_str(m, jbuf, l3, key, out, 63) in
  let ok3 = (r3 == 8 && gdcc18_cstr_eq(out, val) == 1) ? 1 : 0 in
  let r4a = v2_extract_json_str(m, jbuf, l1, key, out, 1) in
  let r4b = v2_extract_json_str(m, jbuf, l1, key, out, 4) in
  let r4c = v2_extract_json_str(m, jbuf, l1, val, out, 63) in
  let ok4 = (r4a == -1 && r4b == -1 && r4c == -1) ? 1 : 0 in
  let total = ok1 + ok2 + ok3 + ok4 + ((_lk + _lv) & 0) in
  let msg = gdcc18_o_out(m) in
  total == 4 ?
    (let _w = gdcc18_write_all(1, msg, lit_st_pass(msg)) in 0 + (_w & 0)) :
    (let _w = gdcc18_write_all(2, msg, lit_st_fail(msg)) in 1 + (_w & 0));

/// Entry point dispatching CLI flags and executing the module workflow.
effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, pipe2, dup2, unlinkat, rename, mkdirat, symlink, readlink, getpid, exit_group) fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(16777216) in
  m <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  let t = gdcc18_o_tmp(m) in
  argc < 2 ? sys_exit(cmd_verify_stack(m, 0)) :
  let a1 = cli_argv_ptr(1) in
  (gdcc18_cstr_eq(a1, t + (lit_cmd_verify_stack(t) & 0)) == 1) ?
    (let jm = (argc >= 3 && gdcc18_cstr_eq(cli_argv_ptr(2), t + 64 + (lit_cmd_json(t + 64) & 0)) == 1) ? 1 : 0 in
     sys_exit(cmd_verify_stack(m, jm))) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_doctor(t) & 0)) == 1) ?
    (let jm = (argc >= 3 && gdcc18_cstr_eq(cli_argv_ptr(2), t + 64 + (lit_cmd_json(t + 64) & 0)) == 1) ? 1 : 0 in
     sys_exit(cmd_doctor(m, jm))) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_run(t) & 0)) == 1 || gdcc18_cstr_eq(a1, t + 64 + (lit_cmd_test(t + 64) & 0)) == 1) ?
    sys_exit(cmd_run_test(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_json(t) & 0)) == 1) ?
    sys_exit(cmd_verify_stack(m, 1)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_help(t) & 0)) == 1 || gdcc18_cstr_eq(a1, t + 64 + (lit_cmd_h(t + 64) & 0)) == 1) ?
    (let _w = gdcc18_write_all(1, gdcc18_o_out(m), lit_usage_main(gdcc18_o_out(m)) - 1) in sys_exit(0 + (_w & 0))) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_version(t) & 0)) == 1) ?
    (let _w = gdcc18_write_all(1, gdcc18_o_out(m), lit_ver_str(gdcc18_o_out(m))) in sys_exit(0 + (_w & 0))) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_selftest(t) & 0)) == 1) ?
    sys_exit(cmd_selftest(m)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_det_compile(t) & 0)) == 1 || gdcc18_cstr_eq(a1, t + 64 + (lit_cmd_compile(t + 64) & 0)) == 1 || gdcc18_cstr_eq(a1, t + 128 + (lit_cmd_build(t + 128) & 0)) == 1) ?
    sys_exit(cmd_det_compile(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_fp(t) & 0)) == 1) ?
    sys_exit(gdcc18_cmd_bootstrap(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_ld(t) & 0)) == 1) ?
    sys_exit(gdcc18_cmd_list_deps(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_bootstrap(t) & 0)) == 1) ?
    sys_exit(gdcc18_cmd_bootstrap(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_sha256(t) & 0)) == 1) ?
    (argc < 3 ?
      (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_usage_sha(gdcc18_o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(cmd_sha256(m, cli_argv_ptr(2)))) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_activate(t) & 0)) == 1 || gdcc18_cstr_eq(a1, t + 64 + (lit_cmd_activate2(t + 64) & 0)) == 1) ?
    sys_exit(cmd_activate(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_rollback(t) & 0)) == 1 || gdcc18_cstr_eq(a1, t + 64 + (lit_cmd_rollback2(t + 64) & 0)) == 1) ?
    sys_exit(cmd_rollback(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_vrec(t) & 0)) == 1 || gdcc18_cstr_eq(a1, t + 64 + (lit_cmd_vrec2(t + 64) & 0)) == 1) ?
    sys_exit(cmd_verify_receipts(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_supply_chain(t) & 0)) == 1) ?
    sys_exit(cmd_supply_chain_verify(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_receipts_all(t) & 0)) == 1) ?
    sys_exit(cmd_receipts_verify_all(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (gdcc18_lit_cmd_bundle(t) & 0)) == 1) ?
    sys_exit(cmd_bundle_extract(m, argc)) :
  (gdcc18_cstr_eq(a1, t + (lit_cmd_check_elf64(t) & 0)) == 1) ?
    (argc < 3 ?
      (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_usage_elf(gdcc18_o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(cmd_check_elf64(m, cli_argv_ptr(2)))) :
  (let _w = gdcc18_write_all(2, gdcc18_o_out(m), lit_usage_main(gdcc18_o_out(m)) - 1) in
   sys_exit(2 + (_w & 0)));
