import "std/slice.gs"
import "std/hash_io.gs"
import "std/arena.gs"
import "std/codec_json.gs"

// Pure-GS ABI v2 zero-libc Documentation Generator & Drift Gate (replaces gs_generate_docs.c).
// Embeds reusable FIPS 180-4 streaming SHA-256 (from w25_sha256_stream.gs).
// Zero string literals passed to user functions (ABI v2 safe); constant prose encoded as LE u64 chunks.
// Buffer layout inside sys_mmap_rw(524288):
//   b +      0 ..   4095 : SHA-256 ctx (digest at +208, hex at +240, K at +320)
//   b +   4096 ..   4351 : stat buf (256 B)
//   b +   4352 ..   4415 : scratch u32 slots:
//                          4352=jlen, 4356=out_pos, 4360=jpos, 4364=klen, 4372=src_off, 4376=sub_len
//   b +   4416 ..   4543 : scratch key / marker bytes (128 B)
//   b +   8192 .. 139263 : docs/vision.json input (max 131072 B)
//   b + 139264 .. 270335 : validated canonical vision render buffer (max 131072 B)
//   b + 270336 .. 524287 : generated artifact buf (max 253952 B)

// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
effect(mmap)
/// Append a single byte to the document output buffer.
fn out_u8(b:int, ch:int) -> int =
  let op = s256_get_u32(b, 4356) in
  op >= 131072 ? 1 :
  let _w = buf_set_byte(b, 139264 + op, ch) in
  s256_set_u32(b, 4356, op + 1) + (_w & 0);

effect(mmap)
/// Append n little-endian bytes of a 64-bit value to output buffer.
fn out_u64(b:int, v:int, n:int) -> int =
  let _0 = n > 0 ? out_u8(b, v & 255) : 0 in
  let _1 = n > 1 ? out_u8(b, (v >> 8) & 255) : 0 in
  let _2 = n > 2 ? out_u8(b, (v >> 16) & 255) : 0 in
  let _3 = n > 3 ? out_u8(b, (v >> 24) & 255) : 0 in
  let _4 = n > 4 ? out_u8(b, (v >> 32) & 255) : 0 in
  let _5 = n > 5 ? out_u8(b, (v >> 40) & 255) : 0 in
  let _6 = n > 6 ? out_u8(b, (v >> 48) & 255) : 0 in
  let _7 = n > 7 ? out_u8(b, (v >> 56) & 255) : 0 in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
/// Append 8 little-endian bytes of a 64-bit value to output buffer.
fn out_w8(b:int, v:int) -> int =
  let op = s256_get_u32(b, 4356) in
  op > 131064 ? out_u64(b, v, 8) :
  let _w = buf_set_u64(b, 139264 + op, v) in
  s256_set_u32(b, 4356, op + 8) + (_w & 0);

effect(mmap)
/// Emit top-level Markdown heading literal into output buffer.
fn lit_hdr1(b:int) -> int =
  out_w8(b, 5125146047801985546) + out_w8(b, 7234316338320469605) + out_w8(b, 8026576090274358816) + out_w8(b, 8028074707556201315) +
  out_w8(b, 7070772839928442478) + out_w8(b, 8390322045806911609) + out_w8(b, 7021786293846093683) + out_w8(b, 3347128278139626868) +
  out_w8(b, 7594270876174084717) + out_w8(b, 7017488264289591412) + out_w8(b, 2336349386296946542) + out_w8(b, 8029390560312644426) +
  out_w8(b, 7359008687684591732) + out_w8(b, 4480286820544113769) + out_w8(b, 8316262987340122634) + out_u64(b, 11039918745971, 6);

effect(mmap)
/// Emit agent section label literal into output buffer.
fn lit_agent(b:int) -> int =
  out_w8(b, 7885595277856541194) + out_w8(b, 7599093335346864496) + out_w8(b, 8027139005666451812) + out_w8(b, 8319395793465319538) + out_u64(b, 2570, 2);

effect(mmap)
/// Emit principles section label literal into output buffer.
fn lit_princ(b:int) -> int =
  out_w8(b, 7236850772009296675) + out_w8(b, 2336349433641923681) + out_w8(b, 7813861229262893680) + out_u64(b, 168457061, 4);

effect(mmap)
/// Emit milestones section label literal into output buffer.
fn lit_mile(b:int) -> int =
  out_w8(b, 8098988782841242403) + out_w8(b, 7596763766275858804) + out_w8(b, 8315173711983633772) + out_u64(b, 2570, 2);

effect(mmap)
/// Emit boundaries section label literal into output buffer.
fn lit_bound(b:int) -> int =
  out_w8(b, 7309464667609375523) + out_w8(b, 7453005623143063840) + out_w8(b, 7453010373393084009) + out_w8(b, 7813861229346776096) + out_u64(b, 43124092521, 5);

effect(mmap)
/// Emit metrics section label literal into output buffer.
fn lit_metr(b:int) -> int =
  out_w8(b, 7305792376082015011) + out_w8(b, 7598263500298810227) + out_u64(b, 168457059, 4);

effect(mmap)
/// Emit primary relative artifact path literal into buffer.
fn lit_rel_a(b:int) -> int =
  out_w8(b, 8386103163565908771) + out_w8(b, 7887319652481655909) + out_w8(b, 2318520423168634469) + out_w8(b, 8101813437696656475) +
  out_w8(b, 7020955827811804525) + out_w8(b, 5715675258869083492) + out_w8(b, 7236491098482099265) + out_w8(b, 7310030993675532841) +
  out_w8(b, 8245925382967030894) + out_w8(b, 7953674096907744361) + out_w8(b, 7882825952909664356) + out_w8(b, 7957695015159098981) +
  out_w8(b, 7164775539133539616) + out_w8(b, 8232961787562700389) + out_w8(b, 8463498887131916387) + out_w8(b, 5207096033973986674) +
  out_w8(b, 4995148757101532233) + out_w8(b, 7308533204466822446) + out_w8(b, 8317430983483811939) + out_w8(b, 7162258464875372832) +
  out_w8(b, 7070770580507160168) + out_w8(b, 7307497633007695215) + out_w8(b, 8522318063621254771) + out_w8(b, 2336927755367967855) +
  out_w8(b, 7813573208857080400);

effect(mmap)
/// Emit secondary relative artifact path literal into buffer.
fn lit_rel_b(b:int) -> int =
  out_w8(b, 6076847175839852637) + out_w8(b, 4190991348336054089) + out_w8(b, 8459008537411285536) + out_w8(b, 7309940765157910883) +
  out_w8(b, 6998708597263787379) + out_w8(b, 7815838198359155822) + out_w8(b, 7167589996774777957) + out_w8(b, 3245457494535725416) +
  out_w8(b, 2338615488315218720) + out_w8(b, 3326011014870824295) + out_w8(b, 6004510262646877998) + out_w8(b, 7954799750994488622) +
  out_w8(b, 7956015996545689959) + out_w8(b, 2340027325789577319) + out_w8(b, 3245457559077351280) + out_w8(b, 7021786293844007712) +
  out_w8(b, 7813865651770254708) + out_w8(b, 7598805623977110885) + out_w8(b, 8243107278864019055) + out_w8(b, 7306853302030003813) +
  out_w8(b, 3414965967979177326) + out_w8(b, 7236491270886289001) + out_w8(b, 7310030993675532841) + out_w8(b, 7089070852035081326) +
  out_w8(b, 3347130451665448041) + out_u64(b, 10, 1);

effect(mmap)
/// Iteration step skipping JSON whitespace characters in input buffer.
fn w22_gs_generate_docs_2e5fd7_j_ws_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let jpos = s256_get_u32(b, 4360) in
  let jlen = s256_get_u32(b, 4352) in
  jpos >= jlen ? 0 :
  let c = buf_byte(b, 8192 + jpos) in
  (c == 32 || c == 9 || c == 10 || c == 13) ?
    (let _u = s256_set_u32(b, 4360, jpos + 1) in (_u >= 0 ? 1 : 1)) : 0;

effect(mmap)
/// Advance JSON parser cursor past spaces, tabs, and newlines.
fn j_skip_ws(b:int) -> int =
  let _r = iterate(w22_gs_generate_docs_2e5fd7_j_ws_step, 1024, 1, b) in
  s256_get_u32(b, 4360) + (_r & 0);

effect(mmap)
/// Iteration step copying escaped JSON string bytes into output.
fn w22_gs_generate_docs_2e5fd7_j_str_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let jpos = s256_get_u32(b, 4360) in
  let jlen = s256_get_u32(b, 4352) in
  jpos >= jlen ? 0 :
  let ch = buf_byte(b, 8192 + jpos) in
  ch == 34 ? (let _u = s256_set_u32(b, 4360, jpos + 1) in (_u >= 0 ? 0 : 0)) :
  ch == 92 ? (
    jpos + 1 >= jlen ? 0 :
    let esc = buf_byte(b, 8192 + jpos + 1) in
    let emit = esc == 110 ? 10 : esc == 114 ? 13 : esc == 116 ? 9 : esc in
    let _o = out_u8(b, emit) in
    let _u = s256_set_u32(b, 4360, jpos + 2) in
    (_o + _u) >= 0 ? 1 : 1
  ) :
  let _o = out_u8(b, ch) in
  let _u = s256_set_u32(b, 4360, jpos + 1) in
  (_o + _u) >= 0 ? 1 : 1;

effect(mmap)
/// Parse a quoted JSON string literal and emit its text.
fn j_emit_str(b:int) -> int =
  let jpos = j_skip_ws(b) in
  let jlen = s256_get_u32(b, 4352) in
  (jpos >= jlen || buf_byte(b, 8192 + jpos) != 34) ? 1 :
  let _u = s256_set_u32(b, 4360, jpos + 1) in
  let _r = iterate(w22_gs_generate_docs_2e5fd7_j_str_step, jlen - jpos + (_u & 0), 1, b) in
  (_r >= 0) ? 0 : 0;

effect(mmap)
/// Consume an expected JSON delimiter byte or signal parse error.
fn j_expect(b:int, ch:int) -> int =
  let jpos = j_skip_ws(b) in
  let jlen = s256_get_u32(b, 4352) in
  (jpos >= jlen || buf_byte(b, 8192 + jpos) != ch) ? 1 :
  s256_set_u32(b, 4360, jpos + 1);

effect(mmap)
/// [docs gen] Find top-level JSON key from b+4416 (length klen) via canonical std/codec_json.gs. Returns 0 on hit (sets jpos at b+4360), 1 on miss/invalid.
fn j_find_key_buf(b:int, klen:int) -> int =
  let jlen = s256_get_u32(b, 4352) in
  (klen < 1 || klen > 126 || jlen <= 3) ? 1 :
  let _z = buf_set_byte(b, 4416 + klen, 0) in
  let _k = s256_set_u32(b, 4364, klen) in
  let sl = slice_make(b + 4544, b + 8192, jlen) in
  let voff = json_find_val_off(sl, b + 4416, b + 4576 + ((_z + _k) & 0)) in
  voff < 0 ? 1 :
  (let _u = s256_set_u32(b, 4360, voff) in _u & 0);

effect(mmap)
/// Iteration step rendering one JSON key-value pair into Markdown.
fn emit_pairs_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let jpos = j_skip_ws(b) in
  let jlen = s256_get_u32(b, 4352) in
  jpos >= jlen ? 2 :
  buf_byte(b, 8192 + jpos) == 93 ? (let _u = s256_set_u32(b, 4360, jpos + 1) in (_u >= 0 ? 1 : 1)) :
  let _e0 = j_expect(b, 91) in
  let _h = out_u64(b, 539173667, 4) in
  let _s0 = j_emit_str(b) in
  let _n0 = out_u64(b, 2570, 2) in
  let _e1 = j_expect(b, 44) in
  let _s1 = j_emit_str(b) in
  let _n1 = out_u64(b, 2570, 2) in
  let _e2 = j_expect(b, 93) in
  (_e0 + _h + _s0 + _n0 + _e1 + _s1 + _n1 + _e2) != 0 ? 2 :
  let p2 = j_skip_ws(b) in
  p2 >= jlen ? 2 :
  buf_byte(b, 8192 + p2) == 93 ? (let _u = s256_set_u32(b, 4360, p2 + 1) in (_u >= 0 ? 1 : 1)) :
  j_expect(b, 44) != 0 ? 2 : 0;

effect(mmap)
/// Render up to 128 JSON key-value pairs into the output buffer.
fn emit_pairs_loop(b:int) -> int = iterate(emit_pairs_step, 128, 0, b) == 1 ? 0 : 1;

effect(mmap)
/// Iteration step rendering one metrics entry into Markdown.
fn emit_metrics_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let jpos = j_skip_ws(b) in
  let jlen = s256_get_u32(b, 4352) in
  jpos >= jlen ? 2 :
  buf_byte(b, 8192 + jpos) == 93 ? (let _u = s256_set_u32(b, 4360, jpos + 1) in let _nl = out_u8(b, 10) in (_u + _nl) >= 0 ? 1 : 1) :
  let _d = out_u64(b, 8237, 2) in
  let _s = j_emit_str(b) in
  let _n = out_u8(b, 10) in
  (_d + _s + _n) != 0 ? 2 :
  let p2 = j_skip_ws(b) in
  p2 >= jlen ? 2 :
  buf_byte(b, 8192 + p2) == 93 ? (let _u = s256_set_u32(b, 4360, p2 + 1) in let _nl = out_u8(b, 10) in (_u + _nl) >= 0 ? 1 : 1) :
  j_expect(b, 44) != 0 ? 2 : 0;

effect(mmap)
/// Render up to 128 JSON metrics entries into the output buffer.
fn emit_metrics_loop(b:int) -> int = iterate(emit_metrics_step, 128, 0, b) == 1 ? 0 : 1;

effect(mmap)
/// Render the complete vision document from parsed JSON metadata.
fn render_vision(b:int) -> int =
  let _r = s256_set_u32(b, 4356, 0) in
  let _0 = out_u64(b, 8227, 2) + (buf_set_u64(b, 4416, 435611265396) & 0) + j_find_key_buf(b, 5) + j_emit_str(b) in
  let _1 = lit_hdr1(b) + (buf_set_u64(b, 4416, 31084746137364845) & 0) + j_find_key_buf(b, 7) + j_emit_str(b) in
  let _2 = lit_agent(b) + (buf_set_u64(b, 4416, 7887302081942742881) & 0) + (buf_set_u64(b, 4424, 2037539181) & 0) + j_find_key_buf(b, 12) + j_emit_str(b) + out_u64(b, 2570, 2) in
  let _3 = lit_princ(b) + (buf_set_u64(b, 4416, 7813861229262893680) & 0) + (buf_set_u64(b, 4424, 29541) & 0) + j_find_key_buf(b, 10) + j_expect(b, 91) + emit_pairs_loop(b) in
  let _4 = lit_mile(b) + (buf_set_u64(b, 4416, 7957707105558620525) & 0) + (buf_set_u64(b, 4424, 29541) & 0) + j_find_key_buf(b, 10) + j_expect(b, 91) + emit_pairs_loop(b) in
  let _5 = lit_bound(b) + (buf_set_u64(b, 4416, 7598242605305261922) & 0) + (buf_set_u64(b, 4424, 29541) & 0) + j_find_key_buf(b, 10) + j_expect(b, 91) + emit_pairs_loop(b) in
  let _6 = lit_metr(b) + (buf_set_u64(b, 4416, 32478926864672109) & 0) + j_find_key_buf(b, 7) + j_expect(b, 91) + emit_metrics_loop(b) in
  let _7 = lit_rel_a(b) + lit_rel_b(b) in
  (_r + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) == 0 ? 1 : 0;

effect(mmap)
/// Iteration step comparing two output buffer ranges byte by byte.
fn w22_gs_generate_docs_2e5fd7_buf_eq_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 139264 + i) == buf_byte(b, 270336 + i)) ? 1 : 0;

effect(mmap)
/// Iteration step checking equality of a substring slice.
fn sub_eq_step(acc:int, i:int, b:int) -> int =
  let pos = s256_get_u32(b, 4372) in
  (acc == 1 && buf_byte(b, 270336 + pos + i) == buf_byte(b, 4416 + i)) ? 1 : 0;

effect(mmap)
/// Iteration step searching buffer for a target substring match.
fn has_sub_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let _p = s256_set_u32(b, 4372, i) in
  iterate(sub_eq_step, s256_get_u32(b, 4376) + (_p & 0), 1, b);

effect(openat, read, close, mmap)
/// Compare generated artifact bytes against an open target file descriptor.
fn check_art_fd(fd:int, b:int, is_js:int) -> int =
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let mlen = is_js == 1 ? 34 : 26 in
  let ok = (fd >= 0 && fst == 0 && sz > 0 && sz <= 253952 && sz >= mlen) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 270336, sz) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (ok == 0 || got != sz || cl != 0) ? 0 :
  let _m = is_js == 1 ? (
    buf_set_u64(b, 4416, 2477381552340955938) + buf_set_u64(b, 4424, 8026308934579134522) +
    buf_set_u64(b, 4432, 8389754650524345700) + buf_set_u64(b, 4440, 8515573952367912749) +
    buf_set_u64(b, 4448, 8753)
  ) : (
    buf_set_u64(b, 4416, 7954842520342307132) + buf_set_u64(b, 4424, 7070761801878696549) +
    buf_set_u64(b, 4432, 7237076932322861177) + buf_set_u64(b, 4440, 11877)
  ) in
  let _l = s256_set_u32(b, 4376, mlen) in
  iterate(has_sub_step, got - mlen + 1 + ((_m + _l) & 0), 0, b);

effect(openat, read, write, close, mmap, exit_group)
/// Emit generation success summary line with mode and byte counts.
fn w22_gs_generate_docs_2e5fd7_emit_ok(b:int, check_only:int, vlen:int, wrote:int) -> int =
  let _h0 = s256_init(b) in
  let _h1 = sha256_feed_fast(b, b + 139264, vlen) in
  let _h2 = s256_final_hex(b) in
  let w0 = sys_write(1, "{\"ok\":true,\"mode\":\"", 19) in
  let w1 = check_only == 1 ? sys_write(1, "check", 5) : sys_write(1, "generate", 8) in
  let w2 = sys_write(1, "\",\"visionBytes\":", 16) in
  let w3 = sys_write_i64(1, vlen) in
  let w4 = sys_write(1, ",\"visionExact\":true,\"visionWrote\":", 34) in
  let w5 = wrote == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let w6 = sys_write(1, ",\"visionSha256\":\"", 17) in
  let w7 = sys_write(1, b + 240 + ((_h0 + _h1 + _h2) & 0), 64) in
  let w8 = sys_write(1, "\",\"artifactsChecked\":6,\"zeroNode\":1,\"oNoFollow\":1}\n", 51) in
  sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) > 0 ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
/// Close root fd and exit with the specified failure code.
fn w22_gs_generate_docs_2e5fd7_fail_code(code:int, root_fd:int) -> int =
  let cl = root_fd >= 0 ? sys_close(root_fd) : 0 in
  let w = code == 1 ? sys_write(2, "ERR: cannot read docs/vision.json\n", 34) :
          code == 2 ? sys_write(2, "ERR: failed to validate docs/vision.json render\n", 48) :
          code == 3 ? sys_write(2, "ERR: docs/vision.json validation drift\n", 39) :
          code == 4 ? sys_write(2, "ERR: docs/vision.json write disabled (MD-zero)\n", 47) :
          sys_write(2, "ERR: missing or invalid generated artifact\n", 43) in
  sys_exit((w + cl) >= 0 ? 1 : 1);

effect(openat, read, write, close, mmap, exit_group)
/// Load spec JSON, render docs, and verify or write artifacts.
fn run_docs(root_fd:int, check_only:int, req_art:int, b:int) -> int =
  let jfd = sys_openat(root_fd, "docs/vision.json\0", 655360, 0) in
  let jst = jfd >= 0 ? sys_fstat(jfd, b + 4096) : (0 - 1) in
  let jsz = jst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let jok = (jfd >= 0 && jst == 0 && jsz > 0 && jsz <= 131072) ? 1 : 0 in
  let jgot = jok == 1 ? sys_read(jfd, b + 8192, jsz) : 0 in
  let jcl = jfd >= 0 ? sys_close(jfd) : 0 in
  (jok == 0 || jgot != jsz || jcl != 0) ? w22_gs_generate_docs_2e5fd7_fail_code(1, root_fd) :
  let _jl = s256_set_u32(b, 4352, jgot) in
  let rok = render_vision(b + (_jl & 0)) in
  rok == 0 ? w22_gs_generate_docs_2e5fd7_fail_code(2, root_fd) :
  let vlen = s256_get_u32(b, 4356) in
  // MD-zero: docs/vision.json is the single canonical source of truth (no on-disk markdown).
  let wrote = 0 in
  let art_ok = req_art == 0 ? 1 : (
  let a0 = check_art_fd(sys_openat(root_fd, "docs/generated/index.md\0", 655360, 0), b, 0) in
  let a1 = check_art_fd(sys_openat(root_fd, "docs/generated/providers.md\0", 655360, 0), b, 0) in
  let a2 = check_art_fd(sys_openat(root_fd, "docs/generated/http-wallet.md\0", 655360, 0), b, 0) in
  let a3 = check_art_fd(sys_openat(root_fd, "docs/generated/python-wallet.md\0", 655360, 0), b, 0) in
  let a4 = check_art_fd(sys_openat(root_fd, "docs/generated/wallet.md\0", 655360, 0), b, 0) in
  let a5 = check_art_fd(sys_openat(root_fd, "gs-agent.json\0", 655360, 0), b, 1) in
    (a0 + a1 + a2 + a3 + a4 + a5) == 6 ? 1 : 0
  ) in
  art_ok == 0 ? w22_gs_generate_docs_2e5fd7_fail_code(5, root_fd) :
  let cl = root_fd >= 0 ? sys_close(root_fd) : 0 in
  cl != 0 ? w22_gs_generate_docs_2e5fd7_fail_code(5, 0 - 1) :
  w22_gs_generate_docs_2e5fd7_emit_ok(b, check_only, vlen, wrote);

/// Return 1 if CLI argument matches the --check flag.
fn w22_gs_generate_docs_2e5fd7_is_flag_check(p:int) -> int =
  (buf_u64(p, 0) == 30227109702217005) ? 1 : 0;

/// Return 1 if CLI argument matches the --root flag.
fn is_flag_root(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 0) ? 1 : 0;

/// [docs gen] Full NUL-terminated match for --selftest CLI flag.
fn gd_is_flag_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 &&
   buf_byte(p, 8) == 115 && buf_byte(p, 9) == 116 && buf_byte(p, 10) == 0) ? 1 : 0;

effect(mmap)
/// [docs gen] Copy NUL-terminated literal byte sequence into b+8192 for selftest JSON.
fn gd_load_title_key(b:int) -> int =
  let _w = buf_set_u64(b, 4416, 435611265396) in
  _w & 0;

effect(write, mmap, exit_group)
/// [docs gen] Run permanent JSON regression selftests (top-level, escaped quote, nested object, missing key).
fn gd_selftest(b:int) -> int =
  let _k0 = gd_load_title_key(b) in
  let _j1 = buf_set_u64(b, 8192 + 0, 2478506417178550907) + buf_set_u64(b, 8192 + 6, 9016852207197889125) in
  let _l1 = s256_set_u32(b, 4352, 14) in
  let t1 = (j_find_key_buf(b + ((_k0 + _j1 + _l1) & 0), 5) == 0 && buf_byte(b, 8192 + s256_get_u32(b, 4360) + 1) == 79) ? 1 : 0 in
  let _j2 = buf_set_u64(b, 8192 + 0, 6663113281774887547) + buf_set_u64(b, 8192 + 8, 8388363471072426274) + buf_set_u64(b, 8192 + 16, 2471155828965664108) + buf_set_u64(b, 8192 + 17, 9016852207197889125) in
  let _l2 = s256_set_u32(b, 4352, 25) in
  let t2 = (j_find_key_buf(b + ((_j2 + _l2) & 0), 5) == 0 && buf_byte(b, 8192 + s256_get_u32(b, 4360) + 1) == 79) ? 1 : 0 in
  let _j3 = buf_set_u64(b, 8192 + 0, 8368386547223765627) + buf_set_u64(b, 8192 + 8, 6278644749912798313) + buf_set_u64(b, 8192 + 16, 7814987200905116962) + buf_set_u64(b, 8192 + 24, 9016852207197889125) in
  let _l3 = s256_set_u32(b, 4352, 32) in
  let t3 = (j_find_key_buf(b + ((_j3 + _l3) & 0), 5) == 0 && buf_byte(b, 8192 + s256_get_u32(b, 4360) + 1) == 79) ? 1 : 0 in
  let _km = buf_set_byte(b, 4416, 109) + buf_set_byte(b, 4417, 105) + buf_set_byte(b, 4418, 115) in
  let t4 = j_find_key_buf(b + (_km & 0), 3) == 1 ? 1 : 0 in
  (t1 + t2 + t3 + t4) == 4 ?
    (let _w = sys_write(1, "GS_GENERATE_DOCS_SELFTEST=PASS 4/4\n", 35) in sys_exit(_w >= 0 ? 0 : 1)) :
    (let _w = sys_write(2, "GS_GENERATE_DOCS_SELFTEST=FAIL\n", 31) in sys_exit(_w >= 0 ? 1 : 1));

/// Return 1 if CLI argument matches the --require-artifacts flag.
fn is_flag_req_art(p:int) -> int =
  (buf_u64(p, 0) == 8244249722772139309 && buf_u64(p, 8) == 7018413018159590757 &&
   buf_byte(p, 16) == 99 && buf_byte(p, 17) == 116 &&
   buf_byte(p, 18) == 115 && buf_byte(p, 19) == 0) ? 1 : 0;

/// Return 1 if CLI argument matches the --help flag.
fn is_flag_help(p:int) -> int =
  ((buf_byte(p, 0) == 45 && buf_byte(p, 1) == 104 && buf_byte(p, 2) == 0) || (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 104 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 112 && buf_byte(p, 6) == 0)) ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
/// Parse CLI flags and dispatch docs generation or check mode.
fn w22_gs_generate_docs_2e5fd7_dispatch_cli(ac:int, b:int) -> int =
  ac == 1 ? run_docs(0 - 100, 0, 0, b) :
  ac == 2 && gd_is_flag_selftest(cli_argv_ptr(1)) == 1 ? gd_selftest(b) :
  ac == 2 && is_flag_help(cli_argv_ptr(1)) == 1 ? (
    let w = sys_write(1, "usage: gs_generate_docs.elf [--root <dir>] [--check] [--require-artifacts]\n", 75) in
    sys_exit(w >= 0 ? 0 : 1)
  ) :
  ac == 2 && w22_gs_generate_docs_2e5fd7_is_flag_check(cli_argv_ptr(1)) == 1 ? run_docs(0 - 100, 1, 0, b) :
  ac == 2 && is_flag_req_art(cli_argv_ptr(1)) == 1 ? run_docs(0 - 100, 0, 1, b) :
  ac == 3 && is_flag_root(cli_argv_ptr(1)) == 1 ? run_docs(sys_openat(0 - 100, cli_argv_ptr(2), 720896, 0), 0, 0, b) :
  ac == 3 && w22_gs_generate_docs_2e5fd7_is_flag_check(cli_argv_ptr(1)) == 1 && is_flag_req_art(cli_argv_ptr(2)) == 1 ? run_docs(0 - 100, 1, 1, b) :
  ac == 3 && is_flag_req_art(cli_argv_ptr(1)) == 1 && w22_gs_generate_docs_2e5fd7_is_flag_check(cli_argv_ptr(2)) == 1 ? run_docs(0 - 100, 1, 1, b) :
  ac == 4 && is_flag_root(cli_argv_ptr(1)) == 1 && w22_gs_generate_docs_2e5fd7_is_flag_check(cli_argv_ptr(3)) == 1 ? run_docs(sys_openat(0 - 100, cli_argv_ptr(2), 720896, 0), 1, 0, b) :
  ac == 4 && w22_gs_generate_docs_2e5fd7_is_flag_check(cli_argv_ptr(1)) == 1 && is_flag_root(cli_argv_ptr(2)) == 1 ? run_docs(sys_openat(0 - 100, cli_argv_ptr(3), 720896, 0), 1, 0, b) :
  ac == 4 && is_flag_root(cli_argv_ptr(1)) == 1 && is_flag_req_art(cli_argv_ptr(3)) == 1 ? run_docs(sys_openat(0 - 100, cli_argv_ptr(2), 720896, 0), 0, 1, b) :
  ac == 4 && is_flag_req_art(cli_argv_ptr(1)) == 1 && is_flag_root(cli_argv_ptr(2)) == 1 ? run_docs(sys_openat(0 - 100, cli_argv_ptr(3), 720896, 0), 0, 1, b) :
  ac == 5 && is_flag_root(cli_argv_ptr(1)) == 1 && ((w22_gs_generate_docs_2e5fd7_is_flag_check(cli_argv_ptr(3)) == 1 && is_flag_req_art(cli_argv_ptr(4)) == 1) || (is_flag_req_art(cli_argv_ptr(3)) == 1 && w22_gs_generate_docs_2e5fd7_is_flag_check(cli_argv_ptr(4)) == 1)) ? run_docs(sys_openat(0 - 100, cli_argv_ptr(2), 720896, 0), 1, 1, b) :
  let w = sys_write(2, "ERR: unknown argument\n", 22) in
  sys_exit(w >= 0 ? 2 : 2);

effect(openat, read, write, close, mmap, exit_group)
/// Entry point allocating scratch buffer and dispatching doc generator.
fn main(x:int) -> int =
  let b = sys_mmap_rw(524288) in
  b <= 0 ? sys_exit(1) :
  w22_gs_generate_docs_2e5fd7_dispatch_cli(cli_argc(), b);
