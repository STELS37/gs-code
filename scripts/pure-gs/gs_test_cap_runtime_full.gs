import "std/arena.gs"
import "std/slice.gs"

// std/arena.gs — std/kit Layer 2 core: syscalls, bump allocator, Slice{ptr,len}, StrBuf.
// Pure-GS zero-libc; uses iterate(step_fn, count, init_acc, ctx) where step_fn(acc, i, ctx) -> acc.
// Avoids colliding with shared_sha256_pure.gs helpers (rd_u*_le, s256_*).

// --- Bump allocator (header 32 B: a+0=cap, a+8=cur, a+16=alloc_count, a+24=hwm) ---

// --- Slice{ptr, len} (16 B: s+0=ptr, s+8=len) ---

// --- Memory / string iterate(step_fn, count, acc, ctx) helpers ---

// Parse signed integer at buf+off. scr (32 B): scr+0=acc(u64), scr+8=ok(u32), scr+12=done(u32)

// --- StrBuf (24 B header: sb+0=buf_ptr, sb+8=len, sb+16=cap) ---

// --- write_all_fd ---

// --- Ergonomic ASCII & path builders (zero-libc) ---

// --- Mission 4.1: safe ByteSlice allocation & remaining-capacity helpers ---

// Allocates sz bytes from arena a and writes {ptr, sz} into out_hdr (16 B).
// Returns 0 on OK, 401 on invalid sz/out_hdr, 402 on invalid arena or OOM.
// Migrated onto std/kit (--dep std/arena.gs: k_get_u32_le, k_put_u32_le, k_get_u64_le, k_put_u64_le)
/// Fold step that checks whether needle bytes match haystack at the current offset.
effect(mmap) fn find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = k_get_u64_le(st, 0) in
  let hlen = k_get_u64_le(st, 8) in
  let ndl = k_get_u64_le(st, 16) in
  let nlen = k_get_u64_le(st, 24) in
  let off = k_get_u64_le(st, 32) in
  let pos = k_get_u64_le(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = k_put_u64_le(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = k_put_u64_le(st, 32, 0) + k_put_u64_le(st, 40, pos + 1) in
    acc + u * 0
  );

/// Searches haystack for needle bytes and returns the first match index or -1.
effect(mmap) fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = k_put_u64_le(st, 0, hay) + k_put_u64_le(st, 8, hlen) + k_put_u64_le(st, 16, ndl) + k_put_u64_le(st, 24, nlen) + k_put_u64_le(st, 32, 0) + k_put_u64_le(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(find_sub_step, max_it + u * 0, 0 - 1, st);

/// Writes a NUL-terminated string at address s to file descriptor fd.
effect(fs_rw, mem) fn emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 4096) in
  sys_write(fd, s, n);

/// Fold step that reads one chunk from a file descriptor into the destination buffer.
effect(fs_ro, mmap) fn read_all_step(acc:int, i:int, st:int) -> int =
  let done = k_get_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = k_get_u64_le(st, 8) in
  let dst = k_get_u64_le(st, 16) in
  let cap = k_get_u64_le(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = k_put_u64_le(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = k_put_u64_le(st, 0, 1) in acc + u * 0) :
  acc + n;

/// Reads up to cap bytes from descriptor fd into dst and returns the total read length.
effect(mmap) fn read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = k_put_u64_le(st, 0, 0) + k_put_u64_le(st, 8, fd) + k_put_u64_le(st, 16, dst) + k_put_u64_le(st, 24, cap) in
  iterate(read_all_step, 256 + u * 0, 0, st);

/// Spawns a child process using the execution context, captures output, and returns its exit code.
effect(proc, fs_ro, mmap) fn run_ctx(ctx:int) -> int =
  let st = k_get_u64_le(ctx, 8) in
  let pfd = k_get_u64_le(ctx, 16) in
  let wstat = k_get_u64_le(ctx, 24) in
  let argv = k_get_u64_le(ctx, 32) in
  let envp = k_get_u64_le(ctx, 40) in
  let out_b = k_get_u64_le(ctx, 48) in
  let out_cap = k_get_u64_le(ctx, 56) in
  let argv0 = k_get_u64_le(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let pr = k_get_u32_le(pfd + r0 * 0, 0) in
  let pw = k_get_u32_le(pfd + r0 * 0, 4) in
  let pid = sys_fork() + (pr + pw) * 0 in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let d1 = sys_dup2(pw + c0 * 0, 1) in
    let d2 = sys_dup2(pw + d1 * 0, 2) in
    let c1 = sys_close(pw + d2 * 0) in
    let ex = sys_execve(argv0 + c1 * 0, argv, envp) in
    sys_exit(127 + ex * 0)
  ) : (
    let c1 = sys_close(pw) in
    let n = read_all_fd(pr + c1 * 0, out_b, out_cap, st) in
    let c0 = sys_close(pr + n * 0) in
    let wp = sys_wait4(pid + c0 * 0, wstat, 0, 0) in
    let raw_st = k_get_u32_le(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = k_put_u64_le(ctx, 96, n) + k_put_u64_le(ctx, 104, rc) in
    rc + u * 0
  );

/// Writes failure message msg to stderr and returns exit code rc.
effect(fs_rw, mem) fn fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

/// Checks whether captured stdout in ctx contains the specified token substring.
effect(mmap) fn has_tok(ctx:int, tok:int, tlen:int) -> int =
  find_sub(k_get_u64_le(ctx, 48), k_get_u64_le(ctx, 96), tok, tlen, k_get_u64_le(ctx, 8) + 64);

/// Executes the embedded /bin/bash script command in context ctx.
effect(fs_ro, proc, mmap) fn run_sh(ctx:int, cmd:int) -> int =
  let pool = k_get_u64_le(ctx, 0) in
  let argv = k_get_u64_le(ctx, 32) in
  let ua = k_put_u64_le(argv, 0, pool + 0) + k_put_u64_le(argv, 8, pool + 10) + k_put_u64_le(argv, 16, cmd) + k_put_u64_le(argv, 24, 0) in
  run_ctx(ctx + ua * 0);
/// Writes embedded test script pool word chunk 0 (bytes 0..64) into buffer p.
effect(mmap) fn init_w_0(p:int) -> int = (buf_set_u64(p, 0, 8314034342958031407) & 0) + (buf_set_u64(p, 8, 6071221735266254952) & 0) + (buf_set_u64(p, 16, 7795575320214453576) & 0) + (buf_set_u64(p, 24, 7593758569219056495) & 0) + (buf_set_u64(p, 32, 7795575320214452846) & 0) + (buf_set_u64(p, 40, 7955998172547998575) & 0) + (buf_set_u64(p, 48, 7094066006648500026) & 0) + (buf_set_u64(p, 56, 3418922014268354153) & 0);
/// Writes embedded test script pool word chunk 1 (bytes 64..128) into buffer p.
effect(mmap) fn init_w_1(p:int) -> int = (buf_set_u64(p, 64, 7593758568381049186) & 0) + (buf_set_u64(p, 72, 7277938396728605294) & 0) + (buf_set_u64(p, 80, 5715666561594781816) & 0) + (buf_set_u64(p, 88, 4995190331830785103) & 0) + (buf_set_u64(p, 96, 4203071554346504016) & 0) + (buf_set_u64(p, 104, 3327929429823270445) & 0) + (buf_set_u64(p, 112, 3251726910032061053) & 0) + (buf_set_u64(p, 120, 6867796215422678373) & 0);
/// Writes embedded test script pool word chunk 2 (bytes 128..192) into buffer p.
effect(mmap) fn init_w_2(p:int) -> int = (buf_set_u64(p, 128, 8873254812629552978) & 0) + (buf_set_u64(p, 136, 5714877021462480210) & 0) + (buf_set_u64(p, 144, 3327929429823142484) & 0) + (buf_set_u64(p, 152, 5714878854661484079) & 0) + (buf_set_u64(p, 160, 2603710958199398220) & 0) + (buf_set_u64(p, 168, 5714877021462480210) & 0) + (buf_set_u64(p, 176, 3419195767971393364) & 0) + (buf_set_u64(p, 184, 8227355657853825895) & 0);
/// Writes embedded test script pool word chunk 3 (bytes 192..256) into buffer p.
effect(mmap) fn init_w_3(p:int) -> int = (buf_set_u64(p, 192, 730257610182520437) & 0) + (buf_set_u64(p, 200, 6007604288485999947) & 0) + (buf_set_u64(p, 208, 5714878966326444882) & 0) + (buf_set_u64(p, 216, 7017504674836406092) & 0) + (buf_set_u64(p, 224, 6876545193147129712) & 0) + (buf_set_u64(p, 232, 7434999217735755115) & 0) + (buf_set_u64(p, 240, 4994019494365635187) & 0) + (buf_set_u64(p, 248, 2603710906710187852) & 0);
/// Writes embedded test script pool word chunk 4 (bytes 256..320) into buffer p.
effect(mmap) fn init_w_4(p:int) -> int = (buf_set_u64(p, 256, 5929345560502816596) & 0) + (buf_set_u64(p, 264, 6877103710425802543) & 0) + (buf_set_u64(p, 272, 7308039748091342708) & 0) + (buf_set_u64(p, 280, 7380385139414888050) & 0) + (buf_set_u64(p, 288, 4705493362341513762) & 0) + (buf_set_u64(p, 296, 6866950733965828669) & 0) + (buf_set_u64(p, 304, 3274224007721929028) & 0) + (buf_set_u64(p, 312, 8391162021251277165) & 0);
/// Writes embedded test script pool word chunk 5 (bytes 320..384) into buffer p.
effect(mmap) fn init_w_5(p:int) -> int = (buf_set_u64(p, 320, 3342072680796091182) & 0) + (buf_set_u64(p, 328, 5495247113320100714) & 0) + (buf_set_u64(p, 336, 5498700892844735817) & 0) + (buf_set_u64(p, 344, 3275074806970139743) & 0) + (buf_set_u64(p, 352, 730260933497086307) & 0) + (buf_set_u64(p, 360, 5928228362266693443) & 0) + (buf_set_u64(p, 368, 6867796215424361021) & 0) + (buf_set_u64(p, 376, 8242558390133280594) & 0);
/// Writes embedded test script pool word chunk 6 (bytes 384..448) into buffer p.
effect(mmap) fn init_w_6(p:int) -> int = (buf_set_u64(p, 384, 3275074807526617193) & 0) + (buf_set_u64(p, 392, 8391173024907027827) & 0) + (buf_set_u64(p, 400, 7308332226908742445) & 0) + (buf_set_u64(p, 408, 4418953768233104174) & 0) + (buf_set_u64(p, 416, 5935550040076592162) & 0) + (buf_set_u64(p, 424, 7598244867693891407) & 0) + (buf_set_u64(p, 432, 730272976602362992) & 0) + (buf_set_u64(p, 440, 6076276490432823629) & 0);
/// Writes embedded test script pool word chunk 7 (bytes 448..512) into buffer p.
effect(mmap) fn init_w_7(p:int) -> int = (buf_set_u64(p, 448, 6867796215424361021) & 0) + (buf_set_u64(p, 456, 7023474872836640594) & 0) + (buf_set_u64(p, 464, 7017504817042714733) & 0) + (buf_set_u64(p, 472, 8243121331951447408) & 0) + (buf_set_u64(p, 480, 7953758467244910966) & 0) + (buf_set_u64(p, 488, 8316510739580151401) & 0) + (buf_set_u64(p, 496, 4922519416058572399) & 0) + (buf_set_u64(p, 504, 7310586211698221629) & 0);
/// Writes embedded test script pool word chunk 8 (bytes 512..576) into buffer p.
effect(mmap) fn init_w_8(p:int) -> int = (buf_set_u64(p, 512, 2603679149199487085) & 0) + (buf_set_u64(p, 520, 4202501960043943035) & 0) + (buf_set_u64(p, 528, 7435299431638118189) & 0) + (buf_set_u64(p, 536, 8459498910755532147) & 0) + (buf_set_u64(p, 544, 7308057336213236844) & 0) + (buf_set_u64(p, 552, 2474825131702638638) & 0) + (buf_set_u64(p, 560, 2337475350806274601) & 0) + (buf_set_u64(p, 568, 2334678994981319207) & 0);
/// Writes embedded test script pool word chunk 9 (bytes 576..640) into buffer p.
effect(mmap) fn init_w_9(p:int) -> int = (buf_set_u64(p, 576, 2819891428372784162) & 0) + (buf_set_u64(p, 584, 6145197237926905120) & 0) + (buf_set_u64(p, 592, 4995653433123479632) & 0) + (buf_set_u64(p, 600, 7359007613902277970) & 0) + (buf_set_u64(p, 608, 4993124340861921568) & 0) + (buf_set_u64(p, 616, 4851031417398054482) & 0) + (buf_set_u64(p, 624, 5643649472079732770) & 0) + (buf_set_u64(p, 632, 2315490451817188421) & 0);
/// Writes embedded test script pool word chunk 10 (bytes 640..704) into buffer p.
effect(mmap) fn init_w_10(p:int) -> int = (buf_set_u64(p, 640, 4705493362341520418) & 0) + (buf_set_u64(p, 648, 2470589721842163746) & 0) + (buf_set_u64(p, 656, 5064665298328887840) & 0) + (buf_set_u64(p, 664, 8026575874232177477) & 0) + (buf_set_u64(p, 672, 2603679157789416202) & 0) + (buf_set_u64(p, 680, 2340882384769000038) & 0) + (buf_set_u64(p, 688, 2459087890679144571) & 0) + (buf_set_u64(p, 696, 5935551075131020103) & 0);
/// Writes embedded test script pool word chunk 11 (bytes 704..768) into buffer p.
effect(mmap) fn init_w_11(p:int) -> int = (buf_set_u64(p, 704, 5070847903687528021) & 0) + (buf_set_u64(p, 712, 5496996590114327637) & 0) + (buf_set_u64(p, 720, 7453010377923194144) & 0) + (buf_set_u64(p, 728, 3613644058748396605) & 0) + (buf_set_u64(p, 736, 3539957303453491259) & 0) + (buf_set_u64(p, 744, 7308901720732278843) & 0) + (buf_set_u64(p, 752, 2603679235098827530) & 0) + (buf_set_u64(p, 760, 4998797971955008843) & 0);
/// Writes embedded test script pool word chunk 12 (bytes 768..832) into buffer p.
effect(mmap) fn init_w_12(p:int) -> int = (buf_set_u64(p, 768, 2748920206899430988) & 0) + (buf_set_u64(p, 776, 2603679235098827552) & 0) + (buf_set_u64(p, 784, 8944251252553370691) & 0) + (buf_set_u64(p, 792, 8027775621775695996) & 0) + (buf_set_u64(p, 800, 5782977473218552352) & 0) + (buf_set_u64(p, 808, 4993728188264043103) & 0) + (buf_set_u64(p, 816, 4703514258742527583) & 0) + (buf_set_u64(p, 824, 7304685142556036169) & 0);
/// Writes embedded test script pool word chunk 13 (bytes 832..896) into buffer p.
effect(mmap) fn init_w_13(p:int) -> int = (buf_set_u64(p, 832, 7809911856627410296) & 0) + (buf_set_u64(p, 840, 2322505172672062053) & 0) + (buf_set_u64(p, 848, 2322504048301406309) & 0) + (buf_set_u64(p, 856, 5931064045704514173) & 0) + (buf_set_u64(p, 864, 5918893456822649665) & 0) + (buf_set_u64(p, 872, 6075161637551034437) & 0) + (buf_set_u64(p, 880, 7308339910404498735) & 0) + (buf_set_u64(p, 888, 7795009067167657843) & 0);
/// Writes embedded test script pool word chunk 14 (bytes 896..960) into buffer p.
effect(mmap) fn init_w_14(p:int) -> int = (buf_set_u64(p, 896, 6877964678763602537) & 0) + (buf_set_u64(p, 904, 8025266528874950512) & 0) + (buf_set_u64(p, 912, 8315720126177698162) & 0) + (buf_set_u64(p, 920, 2331468374957909294) & 0) + (buf_set_u64(p, 928, 6003385319894841389) & 0) + (buf_set_u64(p, 936, 2469463822425018207) & 0) + (buf_set_u64(p, 944, 2340500150379633952) & 0) + (buf_set_u64(p, 952, 6000802551197885285) & 0);
/// Writes embedded test script pool word chunk 15 (bytes 960..1024) into buffer p.
effect(mmap) fn init_w_15(p:int) -> int = (buf_set_u64(p, 960, 5644508277300609887) & 0) + (buf_set_u64(p, 968, 5500379894901459284) & 0) + (buf_set_u64(p, 976, 8223656797089971532) & 0) + (buf_set_u64(p, 984, 7596795690969424229) & 0) + (buf_set_u64(p, 992, 8245914340577342323) & 0) + (buf_set_u64(p, 1000, 2755675354099901281) & 0) + (buf_set_u64(p, 1008, 2338610072325733170) & 0) + (buf_set_u64(p, 1016, 3706566991979494193) & 0);
/// Writes embedded test script pool word chunk 16 (bytes 1024..1088) into buffer p.
effect(mmap) fn init_w_16(p:int) -> int = (buf_set_u64(p, 1024, 8529547743199832114) & 0) + (buf_set_u64(p, 1032, 8246102059684995645) & 0) + (buf_set_u64(p, 1040, 6655231871899954793) & 0) + (buf_set_u64(p, 1048, 7382647088337659940) & 0) + (buf_set_u64(p, 1056, 2316942798947165984) & 0) + (buf_set_u64(p, 1064, 2316574751103395876) & 0) + (buf_set_u64(p, 1072, 6655239606108501298) & 0) + (buf_set_u64(p, 1080, 7382647088337659940) & 0);
/// Writes embedded test script pool word chunk 17 (bytes 1088..1152) into buffer p.
effect(mmap) fn init_w_17(p:int) -> int = (buf_set_u64(p, 1088, 2316942798947165984) & 0) + (buf_set_u64(p, 1096, 4476708180673964068) & 0) + (buf_set_u64(p, 1104, 3611928820723490878) & 0) + (buf_set_u64(p, 1112, 2620070415076767029) & 0) + (buf_set_u64(p, 1120, 2334681474402512936) & 0) + (buf_set_u64(p, 1128, 2603123943173793063) & 0) + (buf_set_u64(p, 1136, 4485057971682289704) & 0) + (buf_set_u64(p, 1144, 3611928820723364128) & 0);
/// Writes embedded test script pool word chunk 18 (bytes 1152..1216) into buffer p.
effect(mmap) fn init_w_18(p:int) -> int = (buf_set_u64(p, 1152, 2620070415076767029) & 0) + (buf_set_u64(p, 1160, 2334681474402512936) & 0) + (buf_set_u64(p, 1168, 2603123943173793063) & 0) + (buf_set_u64(p, 1176, 4485057971682289704) & 0) + (buf_set_u64(p, 1184, 3611928820723233312) & 0) + (buf_set_u64(p, 1192, 9010051564687668533) & 0) + (buf_set_u64(p, 1200, 8225864448870014730) & 0) + (buf_set_u64(p, 1208, 3251711546705076581) & 0);
/// Writes embedded test script pool word chunk 19 (bytes 1216..1280) into buffer p.
effect(mmap) fn init_w_19(p:int) -> int = (buf_set_u64(p, 1216, 5928227103066576748) & 0) + (buf_set_u64(p, 1224, 2469745306494584142) & 0) + (buf_set_u64(p, 1232, 3420032447998210592) & 0) + (buf_set_u64(p, 1240, 7431075863861163374) & 0) + (buf_set_u64(p, 1248, 2819362412202845554) & 0) + (buf_set_u64(p, 1256, 2316908847586102857) & 0) + (buf_set_u64(p, 1264, 2982919462637829244) & 0) + (buf_set_u64(p, 1272, 2892474507751000610) & 0);
/// Writes embedded test script pool word chunk 20 (bytes 1280..1344) into buffer p.
effect(mmap) fn init_w_20(p:int) -> int = (buf_set_u64(p, 1280, 2334672639569782130) & 0) + (buf_set_u64(p, 1288, 4993124340860408621) & 0) + (buf_set_u64(p, 1296, 5065499956488785490) & 0) + (buf_set_u64(p, 1304, 8531335223192985634) & 0) + (buf_set_u64(p, 1312, 2340781556374007343) & 0) + (buf_set_u64(p, 1320, 2333758649255948903) & 0) + (buf_set_u64(p, 1328, 4848491416723735591) & 0) + (buf_set_u64(p, 1336, 8462954332658868263) & 0);
/// Writes embedded test script pool word chunk 21 (bytes 1344..1408) into buffer p.
effect(mmap) fn init_w_21(p:int) -> int = (buf_set_u64(p, 1344, 2467249525339859301) & 0) + (buf_set_u64(p, 1352, 7810759498220578852) & 0) + (buf_set_u64(p, 1360, 2603679094288490598) & 0) + (buf_set_u64(p, 1368, 4998797971955008843) & 0) + (buf_set_u64(p, 1376, 7219057112706598476) & 0) + (buf_set_u64(p, 1384, 2336361558314022501) & 0) + (buf_set_u64(p, 1392, 3251722511974867068) & 0) + (buf_set_u64(p, 1400, 4991190450999599203) & 0);
/// Writes embedded test script pool word chunk 22 (bytes 1408..1472) into buffer p.
effect(mmap) fn init_w_22(p:int) -> int = (buf_set_u64(p, 1408, 8247252536652736324) & 0) + (buf_set_u64(p, 1416, 7310009642303186293) & 0) + (buf_set_u64(p, 1424, 2340499788126109043) & 0) + (buf_set_u64(p, 1432, 4266094258935787615) & 0) + (buf_set_u64(p, 1440, 4264944247103315744) & 0) + (buf_set_u64(p, 1448, 4266351621986869024) & 0) + (buf_set_u64(p, 1456, 2603678934557024032) & 0) + (buf_set_u64(p, 1464, 3706567085361621343) & 0);
/// Writes embedded test script pool word chunk 23 (bytes 1472..1536) into buffer p.
effect(mmap) fn init_w_23(p:int) -> int = (buf_set_u64(p, 1472, 4261078557236797490) & 0) + (buf_set_u64(p, 1480, 2603678934557024032) & 0) + (buf_set_u64(p, 1488, 2334100596478602847) & 0) + (buf_set_u64(p, 1496, 3420032447998158441) & 0) + (buf_set_u64(p, 1504, 4427990750083573114) & 0) + (buf_set_u64(p, 1512, 7959390387979695154) & 0) + (buf_set_u64(p, 1520, 7219057112707579252) & 0) + (buf_set_u64(p, 1528, 4281916597338076773) & 0);
/// Writes embedded test script pool word chunk 24 (bytes 1536..1600) into buffer p.
effect(mmap) fn init_w_24(p:int) -> int = (buf_set_u64(p, 1536, 8533869534109531424) & 0) + (buf_set_u64(p, 1544, 5211862481171459360) & 0) + (buf_set_u64(p, 1552, 5786883775180972605) & 0) + (buf_set_u64(p, 1560, 4993440034679906131) & 0) + (buf_set_u64(p, 1568, 3251709359410651170) & 0) + (buf_set_u64(p, 1576, 5633194400845688385) & 0) + (buf_set_u64(p, 1584, 3775178070988699680) & 0) + (buf_set_u64(p, 1592, 8299325364260338720) & 0);
/// Writes embedded test script pool word chunk 25 (bytes 1600..1664) into buffer p.
effect(mmap) fn init_w_25(p:int) -> int = (buf_set_u64(p, 1600, 730191307659552544) & 0) + (buf_set_u64(p, 1608, 2603130256461423987) & 0) + (buf_set_u64(p, 1616, 2334668950444798559) & 0) + (buf_set_u64(p, 1624, 3258971685312929883) & 0) + (buf_set_u64(p, 1632, 2459032609026637106) & 0) + (buf_set_u64(p, 1640, 2340882384768999984) & 0) + (buf_set_u64(p, 1648, 3258972784824557659) & 0) + (buf_set_u64(p, 1656, 2459032609026637104) & 0);
/// Writes embedded test script pool word chunk 26 (bytes 1664..1728) into buffer p.
effect(mmap) fn init_w_26(p:int) -> int = (buf_set_u64(p, 1664, 7526676316580487729) & 0) + (buf_set_u64(p, 1672, 2337201507734810213) & 0) + (buf_set_u64(p, 1680, 6868061189357913890) & 0) + (buf_set_u64(p, 1688, 6864978184338560338) & 0) + (buf_set_u64(p, 1696, 5278577467341952326) & 0) + (buf_set_u64(p, 1704, 7957705928737955916) & 0) + (buf_set_u64(p, 1712, 8243129243365502525) & 0) + (buf_set_u64(p, 1720, 5269320838350135151) & 0);
/// Writes embedded test script pool word chunk 27 (bytes 1728..1792) into buffer p.
effect(mmap) fn init_w_27(p:int) -> int = (buf_set_u64(p, 1728, 6855671947951690830) & 0) + (buf_set_u64(p, 1736, 6855671939479117929) & 0) + (buf_set_u64(p, 1744, 4919413232278315108) & 0) + (buf_set_u64(p, 1752, 2755675354250028093) & 0) + (buf_set_u64(p, 1760, 3539957303453485618) & 0) + (buf_set_u64(p, 1768, 6143549060351092234) & 0) + (buf_set_u64(p, 1776, 5572118368440568905) & 0) + (buf_set_u64(p, 1784, 7308905025184416848) & 0);
/// Writes embedded test script pool word chunk 28 (bytes 1792..1856) into buffer p.
effect(mmap) fn init_w_28(p:int) -> int = (buf_set_u64(p, 1792, 7811904094120075116) & 0) + (buf_set_u64(p, 1800, 8289475887429398116) & 0) + (buf_set_u64(p, 1808, 5786368246028574824) & 0) + (buf_set_u64(p, 1816, 2603678866354818121) & 0) + (buf_set_u64(p, 1824, 6007604288485999947) & 0) + (buf_set_u64(p, 1832, 4995094665693905746) & 0) + (buf_set_u64(p, 1840, 3251636676413969730) & 0) + (buf_set_u64(p, 1848, 7809644627772993325) & 0);
/// Writes embedded test script pool word chunk 29 (bytes 1856..1920) into buffer p.
effect(mmap) fn init_w_29(p:int) -> int = (buf_set_u64(p, 1856, 7309954817012608288) & 0) + (buf_set_u64(p, 1864, 2319389488241928551) & 0) + (buf_set_u64(p, 1872, 8241987958600838445) & 0) + (buf_set_u64(p, 1880, 7166121103913721971) & 0) + (buf_set_u64(p, 1888, 8315177826527571041) & 0) + (buf_set_u64(p, 1896, 7306016439380765813) & 0) + (buf_set_u64(p, 1904, 7496923742794035062) & 0) + (buf_set_u64(p, 1912, 5918893366071934257) & 0);
/// Writes embedded test script pool word chunk 30 (bytes 1920..1984) into buffer p.
effect(mmap) fn init_w_30(p:int) -> int = (buf_set_u64(p, 1920, 6075161637551034437) & 0) + (buf_set_u64(p, 1928, 8317981825891136303) & 0) + (buf_set_u64(p, 1936, 7434710102129519988) & 0) + (buf_set_u64(p, 1944, 8315667388223860595) & 0) + (buf_set_u64(p, 1952, 7311705455719245151) & 0) + (buf_set_u64(p, 1960, 2459003219844869731) & 0) + (buf_set_u64(p, 1968, 5715735671340356132) & 0) + (buf_set_u64(p, 1976, 8100131176262358095) & 0);
/// Writes embedded test script pool word chunk 31 (bytes 1984..2048) into buffer p.
effect(mmap) fn init_w_31(p:int) -> int = (buf_set_u64(p, 1984, 3271146553073431412) & 0) + (buf_set_u64(p, 1992, 7310010094432777063) & 0) + (buf_set_u64(p, 2000, 7310291509484545388) & 0) + (buf_set_u64(p, 2008, 2315525774161898593) & 0) + (buf_set_u64(p, 2016, 3906083645759368493) & 0) + (buf_set_u64(p, 2024, 4994019494367339040) & 0) + (buf_set_u64(p, 2032, 2461536356657356620) & 0) + (buf_set_u64(p, 2040, 2461256925832177674) & 0);
/// Writes embedded test script pool word chunk 32 (bytes 2048..2112) into buffer p.
effect(mmap) fn init_w_32(p:int) -> int = (buf_set_u64(p, 2048, 5715735671340356132) & 0) + (buf_set_u64(p, 2056, 7522819410548970575) & 0) + (buf_set_u64(p, 2064, 7310034269835129711) & 0) + (buf_set_u64(p, 2072, 3417785037644588845) & 0) + (buf_set_u64(p, 2080, 7304687337137468263) & 0) + (buf_set_u64(p, 2088, 2478787826739799416) & 0) + (buf_set_u64(p, 2096, 6867796215424360992) & 0) + (buf_set_u64(p, 2104, 8242558390133280594) & 0);
/// Writes embedded test script pool word chunk 33 (bytes 2112..2176) into buffer p.
effect(mmap) fn init_w_33(p:int) -> int = (buf_set_u64(p, 2112, 8247621641701716073) & 0) + (buf_set_u64(p, 2120, 6877954509422144869) & 0) + (buf_set_u64(p, 2128, 6874027268401554802) & 0) + (buf_set_u64(p, 2136, 7380385139414623603) & 0) + (buf_set_u64(p, 2144, 3630297618525790242) & 0) + (buf_set_u64(p, 2152, 4775313295041115701) & 0) + (buf_set_u64(p, 2160, 730191317007354197) & 0) + (buf_set_u64(p, 2168, 2315467481774432347) & 0);
/// Writes embedded test script pool word chunk 34 (bytes 2176..2240) into buffer p.
effect(mmap) fn init_w_34(p:int) -> int = (buf_set_u64(p, 2176, 2315468581286060093) & 0) + (buf_set_u64(p, 2184, 7286959576543141981) & 0) + (buf_set_u64(p, 2192, 6868912068568770659) & 0) + (buf_set_u64(p, 2200, 6074886759644152131) & 0) + (buf_set_u64(p, 2208, 5497863005846981961) & 0) + (buf_set_u64(p, 2216, 7309940657194354237) & 0) + (buf_set_u64(p, 2224, 7957700276711813985) & 0) + (buf_set_u64(p, 2232, 7956010554822518116) & 0);
/// Writes embedded test script pool word chunk 35 (bytes 2240..2304) into buffer p.
effect(mmap) fn init_w_35(p:int) -> int = (buf_set_u64(p, 2240, 3560131116779467625) & 0) + (buf_set_u64(p, 2248, 4409701472626287677) & 0) + (buf_set_u64(p, 2256, 3613644058745006116) & 0) + (buf_set_u64(p, 2264, 3539957303453491259) & 0) + (buf_set_u64(p, 2272, 6865258541385326651) & 0) + (buf_set_u64(p, 2280, 2603710962428303682) & 0) + (buf_set_u64(p, 2288, 6867796215424361000) & 0) + (buf_set_u64(p, 2296, 8242558390133280594) & 0);
/// Writes embedded test script pool word chunk 36 (bytes 2304..2368) into buffer p.
effect(mmap) fn init_w_36(p:int) -> int = (buf_set_u64(p, 2304, 8247621641701716073) & 0) + (buf_set_u64(p, 2312, 6877954509422144869) & 0) + (buf_set_u64(p, 2320, 7810700142124299110) & 0) + (buf_set_u64(p, 2328, 5928227103066563174) & 0) + (buf_set_u64(p, 2336, 2469745306494584142) & 0) + (buf_set_u64(p, 2344, 5714876767299838505) & 0) + (buf_set_u64(p, 2352, 8027778951532457812) & 0) + (buf_set_u64(p, 2360, 3271146553073300595) & 0);
/// Writes embedded test script pool word chunk 37 (bytes 2368..2432) into buffer p.
effect(mmap) fn init_w_37(p:int) -> int = (buf_set_u64(p, 2368, 7435282908709876583) & 0) + (buf_set_u64(p, 2376, 8675445219462045555) & 0) + (buf_set_u64(p, 2384, 2315525774161896293) & 0) + (buf_set_u64(p, 2392, 8299945337877046306) & 0) + (buf_set_u64(p, 2400, 8083806800092688995) & 0) + (buf_set_u64(p, 2408, 7435288396792427125) & 0) + (buf_set_u64(p, 2416, 8314037903335513971) & 0) + (buf_set_u64(p, 2424, 7290884012329099109) & 0);
/// Writes embedded test script pool word chunk 38 (bytes 2432..2496) into buffer p.
effect(mmap) fn init_w_38(p:int) -> int = (buf_set_u64(p, 2432, 8463157796595197548) & 0) + (buf_set_u64(p, 2440, 5714878966324556653) & 0) + (buf_set_u64(p, 2448, 4476615766418153292) & 0) + (buf_set_u64(p, 2456, 7815273878500238383) & 0) + (buf_set_u64(p, 2464, 4428280230727060076) & 0) + (buf_set_u64(p, 2472, 2892504430700149552) & 0) + (buf_set_u64(p, 2480, 2819366016988574320) & 0) + (buf_set_u64(p, 2488, 7527520740638684252) & 0);
/// Writes embedded test script pool word chunk 39 (bytes 2496..2560) into buffer p.
effect(mmap) fn init_w_39(p:int) -> int = (buf_set_u64(p, 2496, 4418952939270663273) & 0) + (buf_set_u64(p, 2504, 8227267709778620960) & 0) + (buf_set_u64(p, 2512, 2340882385025261344) & 0) + (buf_set_u64(p, 2520, 6855642055447486555) & 0) + (buf_set_u64(p, 2528, 7214831874204658790) & 0) + (buf_set_u64(p, 2536, 2603711104716578927) & 0) + (buf_set_u64(p, 2544, 6880132590299668347) & 0) + (buf_set_u64(p, 2552, 4204991352429440102) & 0);
/// Writes embedded test script pool word chunk 40 (bytes 2560..2624) into buffer p.
effect(mmap) fn init_w_40(p:int) -> int = (buf_set_u64(p, 2560, 6727597625494827123) & 0) + (buf_set_u64(p, 2568, 7017488082727173418) & 0) + (buf_set_u64(p, 2576, 8387495964820137331) & 0) + (buf_set_u64(p, 2584, 3036371868138938402) & 0) + (buf_set_u64(p, 2592, 7956018234390683689) & 0) + (buf_set_u64(p, 2600, 8315087725776627061) & 0) + (buf_set_u64(p, 2608, 2338605651648537441) & 0) + (buf_set_u64(p, 2616, 7379551918776608301) & 0);
/// Writes embedded test script pool word chunk 41 (bytes 2624..2688) into buffer p.
effect(mmap) fn init_w_41(p:int) -> int = (buf_set_u64(p, 2624, 2473397900309314931) & 0) + (buf_set_u64(p, 2632, 2892504288549478459) & 0) + (buf_set_u64(p, 2640, 2819366016988574320) & 0) + (buf_set_u64(p, 2648, 2749773561524935712) & 0) + (buf_set_u64(p, 2656, 8027138824300077664) & 0) + (buf_set_u64(p, 2664, 7955925913917399154) & 0) + (buf_set_u64(p, 2672, 7214831939807552544) & 0) + (buf_set_u64(p, 2680, 2459076942773821551) & 0);
/// Writes embedded test script pool word chunk 42 (bytes 2688..2752) into buffer p.
effect(mmap) fn init_w_42(p:int) -> int = (buf_set_u64(p, 2688, 7955925549130866468) & 0) + (buf_set_u64(p, 2696, 8750630850899439136) & 0) + (buf_set_u64(p, 2704, 8392863060312680564) & 0) + (buf_set_u64(p, 2712, 8243118371712692072) & 0) + (buf_set_u64(p, 2720, 2317516947043023980) & 0) + (buf_set_u64(p, 2728, 4265257892290520671) & 0) + (buf_set_u64(p, 2736, 4260523313550484000) & 0) + (buf_set_u64(p, 2744, 2322559303038607419) & 0);
/// Writes embedded test script pool word chunk 43 (bytes 2752..2816) into buffer p.
effect(mmap) fn init_w_43(p:int) -> int = (buf_set_u64(p, 2752, 5064614695431728996) & 0) + (buf_set_u64(p, 2760, 7379551918842068307) & 0) + (buf_set_u64(p, 2768, 2338605651648520819) & 0) + (buf_set_u64(p, 2776, 2603679110328444459) & 0) + (buf_set_u64(p, 2784, 3251636814341498463) & 0) + (buf_set_u64(p, 2792, 2747298165540548965) & 0) + (buf_set_u64(p, 2800, 4281622959084412966) & 0) + (buf_set_u64(p, 2808, 2322767127832912928) & 0);
/// Writes embedded test script pool word chunk 44 (bytes 2816..2880) into buffer p.
effect(mmap) fn init_w_44(p:int) -> int = (buf_set_u64(p, 2816, 7568899821956965410) & 0) + (buf_set_u64(p, 2824, 7376654443646492774) & 0) + (buf_set_u64(p, 2832, 8170986714973890920) & 0) + (buf_set_u64(p, 2840, 7526676316580491552) & 0) + (buf_set_u64(p, 2848, 2337201507734810213) & 0) + (buf_set_u64(p, 2856, 6868061189357913890) & 0) + (buf_set_u64(p, 2864, 6864978184338560338) & 0) + (buf_set_u64(p, 2872, 5278577467341952326) & 0);
/// Writes embedded test script pool word chunk 45 (bytes 2880..2944) into buffer p.
effect(mmap) fn init_w_45(p:int) -> int = (buf_set_u64(p, 2880, 7957705928737955916) & 0) + (buf_set_u64(p, 2888, 8028911401498666045) & 0) + (buf_set_u64(p, 2896, 8389772289924949367) & 0) + (buf_set_u64(p, 2904, 7160563331393482089) & 0) + (buf_set_u64(p, 2912, 734691737483766124) & 0) + (buf_set_u64(p, 2920, 7352743357097539685) & 0) + (buf_set_u64(p, 2928, 4419250933747550825) & 0) + (buf_set_u64(p, 2936, 2603679167554266146) & 0);
/// Writes embedded test script pool word chunk 46 (bytes 2944..3008) into buffer p.
effect(mmap) fn init_w_46(p:int) -> int = (buf_set_u64(p, 2944, 2337475284974064455) & 0) + (buf_set_u64(p, 2952, 2459098877307020662) & 0) + (buf_set_u64(p, 2960, 6000279359200513316) & 0) + (buf_set_u64(p, 2968, 8314035282276590164) & 0) + (buf_set_u64(p, 2976, 6147236839962058853) & 0) + (buf_set_u64(p, 2984, 2461791615637791316) & 0) + (buf_set_u64(p, 2992, 6223781451282731847) & 0) + (buf_set_u64(p, 3000, 4706329064242762309) & 0);
/// Writes embedded test script pool word chunk 47 (bytes 3008..3072) into buffer p.
effect(mmap) fn init_w_47(p:int) -> int = (buf_set_u64(p, 3008, 8241983289009787731) & 0) + (buf_set_u64(p, 3016, 4052528754757754724) & 0) + (buf_set_u64(p, 3024, 4268040433036310575) & 0) + (buf_set_u64(p, 3032, 8027775621770324490) & 0) + (buf_set_u64(p, 3040, 5782977473218552352) & 0) + (buf_set_u64(p, 3048, 4993728188264043103) & 0) + (buf_set_u64(p, 3056, 4703514258742527583) & 0) + (buf_set_u64(p, 3064, 7379555244522359881) & 0);
/// Writes embedded test script pool word chunk 48 (bytes 3072..3136) into buffer p.
effect(mmap) fn init_w_48(p:int) -> int = (buf_set_u64(p, 3072, 6207153756819119993) & 0) + (buf_set_u64(p, 3080, 2755675353813176159) & 0) + (buf_set_u64(p, 3088, 2338610072325733170) & 0) + (buf_set_u64(p, 3096, 7022067338618544177) & 0) + (buf_set_u64(p, 3104, 2323330141991930467) & 0) + (buf_set_u64(p, 3112, 8083754967838762018) & 0) + (buf_set_u64(p, 3120, 7434998160921293429) & 0) + (buf_set_u64(p, 3128, 5127102143863464563) & 0);
/// Writes embedded test script pool word chunk 49 (bytes 3136..3200) into buffer p.
effect(mmap) fn init_w_49(p:int) -> int = (buf_set_u64(p, 3136, 7741441943003604819) & 0) + (buf_set_u64(p, 3144, 4213161867582206047) & 0) + (buf_set_u64(p, 3152, 2323344073927454313) & 0) + (buf_set_u64(p, 3160, 2339655453328567913) & 0) + (buf_set_u64(p, 3168, 744016472714584107) & 0) + (buf_set_u64(p, 3176, 2603678985778127203) & 0) + (buf_set_u64(p, 3184, 8387231030336048468) & 0) + (buf_set_u64(p, 3192, 2482441268561535583) & 0);
/// Writes embedded test script pool word chunk 50 (bytes 3200..3264) into buffer p.
effect(mmap) fn init_w_50(p:int) -> int = (buf_set_u64(p, 3200, 2833686823916289056) & 0) + (buf_set_u64(p, 3208, 2338619929465284874) & 0) + (buf_set_u64(p, 3216, 8103229620366898291) & 0) + (buf_set_u64(p, 3224, 7306367056048687665) & 0) + (buf_set_u64(p, 3232, 8658293929091293028) & 0) + (buf_set_u64(p, 3240, 4480272566722652474) & 0) + (buf_set_u64(p, 3248, 8655985693407734048) & 0) + (buf_set_u64(p, 3256, 6000776277838015264) & 0);
/// Writes embedded test script pool word chunk 51 (bytes 3264..3328) into buffer p.
effect(mmap) fn init_w_51(p:int) -> int = (buf_set_u64(p, 3264, 2459033705656705802) & 0) + (buf_set_u64(p, 3272, 8462315670280688676) & 0) + (buf_set_u64(p, 3280, 7379550829149119858) & 0) + (buf_set_u64(p, 3288, 7957705966470067045) & 0) + (buf_set_u64(p, 3296, 6001652472827617314) & 0) + (buf_set_u64(p, 3304, 7935917016947838543) & 0) + (buf_set_u64(p, 3312, 8080056115513355617) & 0) + (buf_set_u64(p, 3320, 7741526625923461749) & 0);
/// Writes embedded test script pool word chunk 52 (bytes 3328..3392) into buffer p.
effect(mmap) fn init_w_52(p:int) -> int = (buf_set_u64(p, 3328, 8243124581543191141) & 0) + (buf_set_u64(p, 3336, 2459029316100385139) & 0) + (buf_set_u64(p, 3344, 7954801743905304950) & 0) + (buf_set_u64(p, 3352, 8080056115514667636) & 0) + (buf_set_u64(p, 3360, 7434998160921293429) & 0) + (buf_set_u64(p, 3368, 8097862602839564915) & 0) + (buf_set_u64(p, 3376, 7017490419151413875) & 0) + (buf_set_u64(p, 3384, 6711037937006426736) & 0);
/// Writes embedded test script pool word chunk 53 (bytes 3392..3456) into buffer p.
effect(mmap) fn init_w_53(p:int) -> int = (buf_set_u64(p, 3392, 742618207705791754) & 0) + (buf_set_u64(p, 3400, 2473398840873478259) & 0) + (buf_set_u64(p, 3408, 7307199386384163616) & 0) + (buf_set_u64(p, 3416, 7162243372372814691) & 0) + (buf_set_u64(p, 3424, 4922519416494760052) & 0) + (buf_set_u64(p, 3432, 7741511173789806639) & 0) + (buf_set_u64(p, 3440, 7866993740126316334) & 0) + (buf_set_u64(p, 3448, 2338620985859206753) & 0);
/// Writes embedded test script pool word chunk 54 (bytes 3456..3520) into buffer p.
effect(mmap) fn init_w_54(p:int) -> int = (buf_set_u64(p, 3456, 8083754967838762018) & 0) + (buf_set_u64(p, 3464, 7597116743800418933) & 0) + (buf_set_u64(p, 3472, 8030879308286485862) & 0) + (buf_set_u64(p, 3480, 8531335223191806574) & 0) + (buf_set_u64(p, 3488, 7379440925215649327) & 0) + (buf_set_u64(p, 3496, 6000804757485679392) & 0) + (buf_set_u64(p, 3504, 7521891469681172514) & 0) + (buf_set_u64(p, 3512, 7306640030194951013) & 0);
/// Writes embedded test script pool word chunk 55 (bytes 3520..3584) into buffer p.
effect(mmap) fn init_w_55(p:int) -> int = (buf_set_u64(p, 3520, 5786373610409063523) & 0) + (buf_set_u64(p, 3528, 7017276122919219012) & 0) + (buf_set_u64(p, 3536, 3255293437995855460) & 0) + (buf_set_u64(p, 3544, 8391162021251277165) & 0) + (buf_set_u64(p, 3552, 3405935511253295648) & 0) + (buf_set_u64(p, 3560, 7953758673404327280) & 0) + (buf_set_u64(p, 3568, 8316510739580151401) & 0) + (buf_set_u64(p, 3576, 7306016439375392367) & 0);
/// Writes embedded test script pool word chunk 56 (bytes 3584..3648) into buffer p.
effect(mmap) fn init_w_56(p:int) -> int = (buf_set_u64(p, 3584, 3612006114233560950) & 0) + (buf_set_u64(p, 3592, 7307218077189482046) & 0) + (buf_set_u64(p, 3600, 2459087890679138926) & 0) + (buf_set_u64(p, 3608, 5935551075131020103) & 0) + (buf_set_u64(p, 3616, 5070847903687528021) & 0) + (buf_set_u64(p, 3624, 5496996590114327637) & 0) + (buf_set_u64(p, 3632, 4426598025097736736) & 0) + (buf_set_u64(p, 3640, 7160569902794172005) & 0);
/// Writes embedded test script pool word chunk 57 (bytes 3648..3712) into buffer p.
effect(mmap) fn init_w_57(p:int) -> int = (buf_set_u64(p, 3648, 8027793189448672616) & 0) + (buf_set_u64(p, 3656, 8750042607799004277) & 0) + (buf_set_u64(p, 3664, 2315467517481740383) & 0) + (buf_set_u64(p, 3672, 8388368156312348222) & 0) + (buf_set_u64(p, 3680, 7526370850066018592) & 0) + (buf_set_u64(p, 3688, 7142746750080786976) & 0) + (buf_set_u64(p, 3696, 7738140083766718561) & 0) + (buf_set_u64(p, 3704, 2338603393672963373) & 0);
/// Writes embedded test script pool word chunk 58 (bytes 3712..3776) into buffer p.
effect(mmap) fn init_w_58(p:int) -> int = (buf_set_u64(p, 3712, 7939639779762906146) & 0) + (buf_set_u64(p, 3720, 7434990404260295781) & 0) + (buf_set_u64(p, 3728, 7953758457711043187) & 0) + (buf_set_u64(p, 3736, 2603679219097888361) & 0) + (buf_set_u64(p, 3744, 6076276490432823629) & 0) + (buf_set_u64(p, 3752, 3420032447998205986) & 0) + (buf_set_u64(p, 3760, 5426648479750190446) & 0) + (buf_set_u64(p, 3768, 3405935511253295677) & 0);
/// Writes embedded test script pool word chunk 59 (bytes 3776..3840) into buffer p.
effect(mmap) fn init_w_59(p:int) -> int = (buf_set_u64(p, 3776, 2483299187373600628) & 0) + (buf_set_u64(p, 3784, 6000804757485679370) & 0) + (buf_set_u64(p, 3792, 7596763813486207010) & 0) + (buf_set_u64(p, 3800, 7954882443254527086) & 0) + (buf_set_u64(p, 3808, 5064665298328887840) & 0) + (buf_set_u64(p, 3816, 7146417799745000261) & 0) + (buf_set_u64(p, 3824, 3255293505323626593) & 0) + (buf_set_u64(p, 3832, 2319408994674570356) & 0);
/// Writes embedded test script pool word chunk 60 (bytes 3840..3904) into buffer p.
effect(mmap) fn init_w_60(p:int) -> int = (buf_set_u64(p, 3840, 2603679219132083501) & 0) + (buf_set_u64(p, 3848, 7219057035433430868) & 0) + (buf_set_u64(p, 3856, 751094489479607909) & 0) + (buf_set_u64(p, 3864, 2473398840873478259) & 0) + (buf_set_u64(p, 3872, 8243124574668022560) & 0) + (buf_set_u64(p, 3880, 7308057365108581993) & 0) + (buf_set_u64(p, 3888, 2471156043344912494) & 0) + (buf_set_u64(p, 3896, 3404193767999222816) & 0);
/// Writes embedded test script pool word chunk 61 (bytes 3904..3968) into buffer p.
effect(mmap) fn init_w_61(p:int) -> int = (buf_set_u64(p, 3904, 7812748569684108644) & 0) + (buf_set_u64(p, 3912, 6000804757485679370) & 0) + (buf_set_u64(p, 3920, 7311066712124891170) & 0) + (buf_set_u64(p, 3928, 7741534023132277106) & 0) + (buf_set_u64(p, 3936, 5426648590172843621) & 0) + (buf_set_u64(p, 3944, 3404193759409217570) & 0) + (buf_set_u64(p, 3952, 7812748569684108644) & 0) + (buf_set_u64(p, 3960, 2459080240218401034) & 0);
/// Writes embedded test script pool word chunk 62 (bytes 3968..4032) into buffer p.
effect(mmap) fn init_w_62(p:int) -> int = (buf_set_u64(p, 3968, 8097862594654848804) & 0) + (buf_set_u64(p, 3976, 3276762806965597728) & 0) + (buf_set_u64(p, 3984, 2603679193093599092) & 0) + (buf_set_u64(p, 3992, 2319692595691474772) & 0) + (buf_set_u64(p, 4000, 3420032447998206001) & 0) + (buf_set_u64(p, 4008, 2755695136836711790) & 0) + (buf_set_u64(p, 4016, 751649687116725041) & 0) + (buf_set_u64(p, 4024, 6000802551197885285) & 0);
/// Writes embedded test script pool word chunk 63 (bytes 4032..4096) into buffer p.
effect(mmap) fn init_w_63(p:int) -> int = (buf_set_u64(p, 4032, 5644508277300609887) & 0) + (buf_set_u64(p, 4040, 5500379894901459284) & 0) + (buf_set_u64(p, 4048, 8223656797089971532) & 0) + (buf_set_u64(p, 4056, 8031111580033966437) & 0) + (buf_set_u64(p, 4064, 8028911401163449707) & 0) + (buf_set_u64(p, 4072, 8457591193623356791) & 0) + (buf_set_u64(p, 4080, 3613644058749593966) & 0) + (buf_set_u64(p, 4088, 3539957303453491259) & 0);
/// Writes embedded test script pool word chunk 64 (bytes 4096..4160) into buffer p.
effect(mmap) fn init_w_64(p:int) -> int = (buf_set_u64(p, 4096, 8295743114948732426) & 0) + (buf_set_u64(p, 4104, 2315504723435855976) & 0) + (buf_set_u64(p, 4112, 7598247079352230243) & 0) + (buf_set_u64(p, 4120, 7954882443254528358) & 0) + (buf_set_u64(p, 4128, 2315495962508010016) & 0) + (buf_set_u64(p, 4136, 3404193759409681714) & 0) + (buf_set_u64(p, 4144, 7812748569684108644) & 0) + (buf_set_u64(p, 4152, 8367753189935428128) & 0);
/// Writes embedded test script pool word chunk 65 (bytes 4160..4224) into buffer p.
effect(mmap) fn init_w_65(p:int) -> int = (buf_set_u64(p, 4160, 8027775621405762920) & 0) + (buf_set_u64(p, 4168, 5782977473218552352) & 0) + (buf_set_u64(p, 4176, 4993728188264043103) & 0) + (buf_set_u64(p, 4184, 4703514258742527583) & 0) + (buf_set_u64(p, 4192, 8030869648866036809) & 0) + (buf_set_u64(p, 4200, 6876545193147121006) & 0) + (buf_set_u64(p, 4208, 6873730494919109729) & 0) + (buf_set_u64(p, 4216, 2315541120234647663) & 0);
/// Writes embedded test script pool word chunk 66 (bytes 4224..4288) into buffer p.
effect(mmap) fn init_w_66(p:int) -> int = (buf_set_u64(p, 4224, 7599935560294213182) & 0) + (buf_set_u64(p, 4232, 7568978010728112244) & 0) + (buf_set_u64(p, 4240, 5126259798441140326) & 0) + (buf_set_u64(p, 4248, 8511926859307426387) & 0) + (buf_set_u64(p, 4256, 8031094034940916325) & 0) + (buf_set_u64(p, 4264, 5716233556031595883) & 0) + (buf_set_u64(p, 4272, 2319389238172328523) & 0) + (buf_set_u64(p, 4280, 8461752935429451582) & 0);
/// Writes embedded test script pool word chunk 67 (bytes 4288..4352) into buffer p.
effect(mmap) fn init_w_67(p:int) -> int = (buf_set_u64(p, 4288, 4265232370667383916) & 0) + (buf_set_u64(p, 4296, 7162142251666666528) & 0) + (buf_set_u64(p, 4304, 4854690488309018472) & 0) + (buf_set_u64(p, 4312, 5283934391173599297) & 0) + (buf_set_u64(p, 4320, 4416989263680193869) & 0) + (buf_set_u64(p, 4328, 7018141077371175238) & 0) + (buf_set_u64(p, 4336, 7308057365376298867) & 0) + (buf_set_u64(p, 4344, 7311435031524761454) & 0);
/// Writes embedded test script pool word chunk 68 (bytes 4352..4416) into buffer p.
effect(mmap) fn init_w_68(p:int) -> int = (buf_set_u64(p, 4352, 7311140332545335140) & 0) + (buf_set_u64(p, 4360, 7286889283661471778) & 0) + (buf_set_u64(p, 4368, 7594769027721095544) & 0) + (buf_set_u64(p, 4376, 2459080240218401034) & 0) + (buf_set_u64(p, 4384, 8097862594654848804) & 0) + (buf_set_u64(p, 4392, 3276762806965597728) & 0) + (buf_set_u64(p, 4400, 2603679193093599092) & 0) + (buf_set_u64(p, 4408, 3972237681517875028) & 0);
/// Writes embedded test script pool word chunk 69 (bytes 4416..4480) into buffer p.
effect(mmap) fn init_w_69(p:int) -> int = (buf_set_u64(p, 4416, 7939694845922065952) & 0) + (buf_set_u64(p, 4424, 3541586541986737269) & 0) + (buf_set_u64(p, 4432, 7280753129421021243) & 0) + (buf_set_u64(p, 4440, 6868912068568770659) & 0) + (buf_set_u64(p, 4448, 6074886759644152131) & 0) + (buf_set_u64(p, 4456, 5497863005846981961) & 0) + (buf_set_u64(p, 4464, 7309940657194354237) & 0) + (buf_set_u64(p, 4472, 7741534091667796833) & 0);
/// Writes embedded test script pool word chunk 70 (bytes 4480..4544) into buffer p.
effect(mmap) fn init_w_70(p:int) -> int = (buf_set_u64(p, 4480, 8606216625674219109) & 0) + (buf_set_u64(p, 4488, 6878245068203844709) & 0) + (buf_set_u64(p, 4496, 2755675354065893477) & 0) + (buf_set_u64(p, 4504, 2338610072325733170) & 0) + (buf_set_u64(p, 4512, 2334668950277065265) & 0) + (buf_set_u64(p, 4520, 2473398840873478259) & 0) + (buf_set_u64(p, 4528, 7956010202818503456) & 0) + (buf_set_u64(p, 4536, 2336916768757656948) & 0);
/// Writes embedded test script pool word chunk 71 (bytes 4544..4608) into buffer p.
effect(mmap) fn init_w_71(p:int) -> int = (buf_set_u64(p, 4544, 8083754967838762018) & 0) + (buf_set_u64(p, 4552, 7597116743800418933) & 0) + (buf_set_u64(p, 4560, 8030879308286485862) & 0) + (buf_set_u64(p, 4568, 8097862650670621294) & 0) + (buf_set_u64(p, 4576, 8391381677535404147) & 0) + (buf_set_u64(p, 4584, 8011108928433037420) & 0) + (buf_set_u64(p, 4592, 5786373610409063541) & 0) + (buf_set_u64(p, 4600, 8319325420325580612) & 0);
/// Writes embedded test script pool word chunk 72 (bytes 4608..4672) into buffer p.
effect(mmap) fn init_w_72(p:int) -> int = (buf_set_u64(p, 4608, 8531335223191806582) & 0) + (buf_set_u64(p, 4616, 4481680229235256879) & 0) + (buf_set_u64(p, 4624, 7954879164786094374) & 0) + (buf_set_u64(p, 4632, 5125694988765848842) & 0) + (buf_set_u64(p, 4640, 6148081239611105107) & 0) + (buf_set_u64(p, 4648, 6144703492847653966) & 0) + (buf_set_u64(p, 4656, 2327315652143828044) & 0) + (buf_set_u64(p, 4664, 7871569148669683058) & 0);
/// Writes embedded test script pool word chunk 73 (bytes 4672..4736) into buffer p.
effect(mmap) fn init_w_73(p:int) -> int = (buf_set_u64(p, 4672, 8028911401163845225) & 0) + (buf_set_u64(p, 4680, 7017579523602670967) & 0) + (buf_set_u64(p, 4688, 2315534583211516268) & 0) + (buf_set_u64(p, 4696, 7599935560294213182) & 0) + (buf_set_u64(p, 4704, 7568978010728112244) & 0) + (buf_set_u64(p, 4712, 5126259798441140326) & 0) + (buf_set_u64(p, 4720, 7863408512966074963) & 0) + (buf_set_u64(p, 4728, 7308057365108256361) & 0);
/// Writes embedded test script pool word chunk 74 (bytes 4736..4800) into buffer p.
effect(mmap) fn init_w_74(p:int) -> int = (buf_set_u64(p, 4736, 5282231212526674030) & 0) + (buf_set_u64(p, 4744, 3255293437474456902) & 0) + (buf_set_u64(p, 4752, 3251654045918585187) & 0) + (buf_set_u64(p, 4760, 3251651846778156077) & 0) + (buf_set_u64(p, 4768, 6063008521135681325) & 0) + (buf_set_u64(p, 4776, 3346306899116314701) & 0) + (buf_set_u64(p, 4784, 7219057035436258164) & 0) + (buf_set_u64(p, 4792, 2336361558314022501) & 0);
/// Writes embedded test script pool word chunk 75 (bytes 4800..4864) into buffer p.
effect(mmap) fn init_w_75(p:int) -> int = (buf_set_u64(p, 4800, 7526676315842690610) & 0) + (buf_set_u64(p, 4808, 2337201507734810213) & 0) + (buf_set_u64(p, 4816, 6868061189357913890) & 0) + (buf_set_u64(p, 4824, 6864978184338560338) & 0) + (buf_set_u64(p, 4832, 5278577467341952326) & 0) + (buf_set_u64(p, 4840, 7957705928737955916) & 0) + (buf_set_u64(p, 4848, 7809628182510398781) & 0) + (buf_set_u64(p, 4856, 8675445142002823020) & 0);
/// Writes embedded test script pool word chunk 76 (bytes 4864..4928) into buffer p.
effect(mmap) fn init_w_76(p:int) -> int = (buf_set_u64(p, 4864, 4476615844200343920) & 0) + (buf_set_u64(p, 4872, 8388368156682039846) & 0) + (buf_set_u64(p, 4880, 8098328002742071584) & 0) + (buf_set_u64(p, 4888, 2315495962508010016) & 0) + (buf_set_u64(p, 4896, 8371985343990473762) & 0) + (buf_set_u64(p, 4904, 3342908365418294625) & 0) + (buf_set_u64(p, 4912, 8583996173226242932) & 0) + (buf_set_u64(p, 4920, 6000563957007149416) & 0);
/// Writes embedded test script pool word chunk 77 (bytes 4928..4992) into buffer p.
effect(mmap) fn init_w_77(p:int) -> int = (buf_set_u64(p, 4928, 3251709300438081597) & 0) + (buf_set_u64(p, 4936, 2340882385024786546) & 0) + (buf_set_u64(p, 4944, 6855642055447486555) & 0) + (buf_set_u64(p, 4952, 8026575875218612844) & 0) + (buf_set_u64(p, 4960, 2603679110331263264) & 0) + (buf_set_u64(p, 4968, 2603678981477788767) & 0) + (buf_set_u64(p, 4976, 2334681474402512936) & 0) + (buf_set_u64(p, 4984, 8314046643777397543) & 0);
/// Writes embedded test script pool word chunk 78 (bytes 4992..5056) into buffer p.
effect(mmap) fn init_w_78(p:int) -> int = (buf_set_u64(p, 4992, 2315458406748806251) & 0) + (buf_set_u64(p, 5000, 2336916755951139677) & 0) + (buf_set_u64(p, 5008, 2819366016988574320) & 0) + (buf_set_u64(p, 5016, 7742639306760544611) & 0) + (buf_set_u64(p, 5024, 2322493387786712156) & 0) + (buf_set_u64(p, 5032, 7598258805770775653) & 0) + (buf_set_u64(p, 5040, 6661709123788633198) & 0) + (buf_set_u64(p, 5048, 2480462103570294638) & 0);
/// Writes embedded test script pool word chunk 79 (bytes 5056..5120) into buffer p.
effect(mmap) fn init_w_79(p:int) -> int = (buf_set_u64(p, 5056, 8026575875424526395) & 0) + (buf_set_u64(p, 5064, 2322767229600097646) & 0) + (buf_set_u64(p, 5072, 8371985343990473762) & 0) + (buf_set_u64(p, 5080, 3342908365418294625) & 0) + (buf_set_u64(p, 5088, 2459033704282354548) & 0) + (buf_set_u64(p, 5096, 7022289689428972580) & 0) + (buf_set_u64(p, 5104, 8371739144202055789) & 0) + (buf_set_u64(p, 5112, 2315536773824804467) & 0);
/// Writes embedded test script pool word chunk 80 (bytes 5120..5184) into buffer p.
effect(mmap) fn init_w_80(p:int) -> int = (buf_set_u64(p, 5120, 2603679227582621222) & 0) + (buf_set_u64(p, 5128, 7881708569233476948) & 0) + (buf_set_u64(p, 5136, 8319325420393751920) & 0) + (buf_set_u64(p, 5144, 2459003262812302966) & 0) + (buf_set_u64(p, 5152, 7022289689428972580) & 0) + (buf_set_u64(p, 5160, 8371739144202055789) & 0) + (buf_set_u64(p, 5168, 8295743114944083571) & 0) + (buf_set_u64(p, 5176, 2315504723435855976) & 0);
/// Writes embedded test script pool word chunk 81 (bytes 5184..5248) into buffer p.
effect(mmap) fn init_w_81(p:int) -> int = (buf_set_u64(p, 5184, 7598247079352230243) & 0) + (buf_set_u64(p, 5192, 7954882443254528358) & 0) + (buf_set_u64(p, 5200, 3405935511253295648) & 0) + (buf_set_u64(p, 5208, 7234314156444049780) & 0) + (buf_set_u64(p, 5216, 3833161565233968174) & 0) + (buf_set_u64(p, 5224, 7306016439376289847) & 0) + (buf_set_u64(p, 5232, 3612006114233560950) & 0) + (buf_set_u64(p, 5240, 7307218077189482046) & 0);
/// Writes embedded test script pool word chunk 82 (bytes 5248..5312) into buffer p.
effect(mmap) fn init_w_82(p:int) -> int = (buf_set_u64(p, 5248, 2459087890679138926) & 0) + (buf_set_u64(p, 5256, 5935551075131020103) & 0) + (buf_set_u64(p, 5264, 5070847903687528021) & 0) + (buf_set_u64(p, 5272, 5496996590114327637) & 0) + (buf_set_u64(p, 5280, 4426598025097736736) & 0) + (buf_set_u64(p, 5288, 7809628156589731700) & 0) + (buf_set_u64(p, 5296, 7022342603781140332) & 0) + (buf_set_u64(p, 5304, 2315523545295581293) & 0);
/// Writes embedded test script pool word chunk 83 (bytes 5312..5376) into buffer p.
effect(mmap) fn init_w_83(p:int) -> int = (buf_set_u64(p, 5312, 7599935560294213182) & 0) + (buf_set_u64(p, 5320, 7136632446500544628) & 0) + (buf_set_u64(p, 5328, 6063008520224142433) & 0) + (buf_set_u64(p, 5336, 6873726005601914957) & 0) + (buf_set_u64(p, 5344, 8391162021251277165) & 0) + (buf_set_u64(p, 5352, 4332500699241998894) & 0) + (buf_set_u64(p, 5360, 2832288434807578684) & 0) + (buf_set_u64(p, 5368, 7308604895937592074) & 0);
/// Writes embedded test script pool word chunk 84 (bytes 5376..5440) into buffer p.
effect(mmap) fn init_w_84(p:int) -> int = (buf_set_u64(p, 5376, 2478212769067842082) & 0) + (buf_set_u64(p, 5384, 7598542776403364396) & 0) + (buf_set_u64(p, 5392, 3564073676919959151) & 0) + (buf_set_u64(p, 5400, 8247338198264065058) & 0) + (buf_set_u64(p, 5408, 7435012122800169593) & 0) + (buf_set_u64(p, 5416, 8097862602839564915) & 0) + (buf_set_u64(p, 5424, 7017490419151413875) & 0) + (buf_set_u64(p, 5432, 7290611393742649968) & 0);
/// Writes embedded test script pool word chunk 85 (bytes 5440..5504) into buffer p.
effect(mmap) fn init_w_85(p:int) -> int = (buf_set_u64(p, 5440, 755771707593287032) & 0) + (buf_set_u64(p, 5448, 2334668949822591818) & 0) + (buf_set_u64(p, 5456, 2473398840873478259) & 0) + (buf_set_u64(p, 5464, 8243124574668022560) & 0) + (buf_set_u64(p, 5472, 5572118367956461161) & 0) + (buf_set_u64(p, 5480, 7881128242343527504) & 0) + (buf_set_u64(p, 5488, 3347427302390197857) & 0) + (buf_set_u64(p, 5496, 3404193700592448362) & 0);
/// Writes embedded test script pool word chunk 86 (bytes 5504..5568) into buffer p.
effect(mmap) fn init_w_86(p:int) -> int = (buf_set_u64(p, 5504, 7812748569684108644) & 0) + (buf_set_u64(p, 5512, 8367753189935428128) & 0) + (buf_set_u64(p, 5520, 8027775621405762920) & 0) + (buf_set_u64(p, 5528, 5782977473218552352) & 0) + (buf_set_u64(p, 5536, 4993728188264043103) & 0) + (buf_set_u64(p, 5544, 4703514258742527583) & 0) + (buf_set_u64(p, 5552, 8030869648866036809) & 0) + (buf_set_u64(p, 5560, 8747795266263203182) & 0);
/// Writes embedded test script pool word chunk 87 (bytes 5568..5632) into buffer p.
effect(mmap) fn init_w_87(p:int) -> int = (buf_set_u64(p, 5568, 7234319696884687199) & 0) + (buf_set_u64(p, 5576, 7959953386440127839) & 0) + (buf_set_u64(p, 5584, 2755675354283729759) & 0) + (buf_set_u64(p, 5592, 2338610072325733170) & 0) + (buf_set_u64(p, 5600, 7521966898031233585) & 0) + (buf_set_u64(p, 5608, 4702707247185272943) & 0) + (buf_set_u64(p, 5616, 5569075109635972944) & 0) + (buf_set_u64(p, 5624, 5781861387345485637) & 0);
/// Writes embedded test script pool word chunk 88 (bytes 5632..5696) into buffer p.
effect(mmap) fn init_w_88(p:int) -> int = (buf_set_u64(p, 5632, 8030592660757762881) & 0) + (buf_set_u64(p, 5640, 2319702780134648927) & 0) + (buf_set_u64(p, 5648, 7810684524600517988) & 0) + (buf_set_u64(p, 5656, 4427994409562431334) & 0) + (buf_set_u64(p, 5664, 6077962149081924900) & 0) + (buf_set_u64(p, 5672, 7882821499124470597) & 0) + (buf_set_u64(p, 5680, 7306640029973036385) & 0) + (buf_set_u64(p, 5688, 7738140083770848355) & 0);
/// Writes embedded test script pool word chunk 89 (bytes 5696..5760) into buffer p.
effect(mmap) fn init_w_89(p:int) -> int = (buf_set_u64(p, 5696, 8031079577759600701) & 0) + (buf_set_u64(p, 5704, 8247323940002620779) & 0) + (buf_set_u64(p, 5712, 3472608671710410857) & 0) + (buf_set_u64(p, 5720, 8029460117913434656) & 0) + (buf_set_u64(p, 5728, 5116100318664156516) & 0) + (buf_set_u64(p, 5736, 6148081239611105107) & 0) + (buf_set_u64(p, 5744, 6144703492847653966) & 0) + (buf_set_u64(p, 5752, 23453963051158604) & 0);
/// Writes embedded test script pool word chunk 90 (bytes 5760..5788) into buffer p.
effect(mmap) fn init_w_90(p:int) -> int = (buf_set_u64(p, 5760, 5935551075131020103) & 0) + (buf_set_u64(p, 5768, 5070847903687528021) & 0) + (buf_set_u64(p, 5776, 5496996590114327637) & 0) + k_put_u32_le(p, 5784, 10);
/// Invokes embedded script pool writer group 0 to populate buffer p.
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
/// Invokes embedded script pool writer group 1 to populate buffer p.
effect(mmap) fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
/// Invokes embedded script pool writer group 2 to populate buffer p.
effect(mmap) fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p) + init_w_34(p) + init_w_35(p) + init_w_36(p) + init_w_37(p) + init_w_38(p) + init_w_39(p) + init_w_40(p) + init_w_41(p) + init_w_42(p) + init_w_43(p) + init_w_44(p) + init_w_45(p) + init_w_46(p) + init_w_47(p);
/// Invokes embedded script pool writer group 3 to populate buffer p.
effect(mmap) fn init_g_3(p:int) -> int = init_w_48(p) + init_w_49(p) + init_w_50(p) + init_w_51(p) + init_w_52(p) + init_w_53(p) + init_w_54(p) + init_w_55(p) + init_w_56(p) + init_w_57(p) + init_w_58(p) + init_w_59(p) + init_w_60(p) + init_w_61(p) + init_w_62(p) + init_w_63(p);
/// Invokes embedded script pool writer group 4 to populate buffer p.
effect(mmap) fn init_g_4(p:int) -> int = init_w_64(p) + init_w_65(p) + init_w_66(p) + init_w_67(p) + init_w_68(p) + init_w_69(p) + init_w_70(p) + init_w_71(p) + init_w_72(p) + init_w_73(p) + init_w_74(p) + init_w_75(p) + init_w_76(p) + init_w_77(p) + init_w_78(p) + init_w_79(p);
/// Invokes embedded script pool writer group 5 to populate buffer p.
effect(mmap) fn init_g_5(p:int) -> int = init_w_80(p) + init_w_81(p) + init_w_82(p) + init_w_83(p) + init_w_84(p) + init_w_85(p) + init_w_86(p) + init_w_87(p) + init_w_88(p) + init_w_89(p) + init_w_90(p);
/// Initializes the top-level embedded payload pool chunk by invoking group writers init_g_0..init_g_5.
effect(mmap) fn init_t_0(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p) + init_g_3(p) + init_g_4(p) + init_g_5(p);
/// Populates the embedded test-harness script pool buffer at address p.
effect(mmap) fn init_pool(p:int) -> int = init_t_0(p);
effect(openat, read, write, close, mmap, proc, exit_group)
/// Run full cap runtime suite.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let pool = mem + 0 in
  let ip = init_pool(pool) in
  let ctx = mem + 16384 + ip * 0 in
  let st = mem + 20480 in
  let pfd = mem + 24576 in
  let wstat = mem + 24608 in
  let argv = mem + 24640 in
  let envp = mem + 24768 in
  let out_b = mem + 32768 in
  let uc = k_put_u64_le(ctx, 0, pool) + k_put_u64_le(ctx, 8, st) + k_put_u64_le(ctx, 16, pfd) + k_put_u64_le(ctx, 24, wstat) + k_put_u64_le(ctx, 32, argv) + k_put_u64_le(ctx, 40, envp) + k_put_u64_le(ctx, 48, out_b) + k_put_u64_le(ctx, 56, 65536) in
  let ue = k_put_u64_le(envp, 0, pool + 13) + k_put_u64_le(envp, 8, 0) in
  let rc = run_sh(ctx + (uc + ue) * 0, pool + 79) in
  let ok = has_tok(ctx, pool + 5735, 24) in
  let nout = k_get_u64_le(ctx, 96) in
  rc != 0 || ok < 0 ? fail_msg(pool + 5760 + (rc + ok + nout) * 0, 1) :
  let w = sys_write(1, out_b + (rc + ok) * 0, nout) in
  sys_exit(0 + w * 0);
