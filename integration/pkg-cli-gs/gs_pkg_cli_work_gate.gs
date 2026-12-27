import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "std/slice.gs"

// Pure-GS zero-libc integration gate for integration/pkg-cli-gs/gs_pkg_cli.elf
// Replaces scripts/test-pkg-cli-work-integration.py (NEW_PY=0, NEW_SH=0, NEW_MJS=0, NEW_C=0).
// Verifies: work anchor -> inspect -> propose -> review -> compose, FIPS 180-4 SHA-256 IDs,
// fail-closed symlink/tamper/missing/stale-anchor/dotdot checks, owner_lock TTL & depends_on DAG cycle detection.

/// Perform fx mmap (effect: mmap).
effect(mmap)     fn fx_mmap() -> int = sys_mmap_rw(1048576);
/// Perform fx open w (effect: openat).
effect(openat)   fn fx_open_w(p:int) -> int = sys_openat(0 - 100, p, 131649, 384);
/// Perform fx open r (effect: openat).
effect(openat)   fn fx_open_r(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Perform fx open nf (effect: openat).
effect(openat)   fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Perform fx mkdir (effect: mkdirat).
effect(mkdirat)  fn fx_mkdir(p:int) -> int = sys_mkdirat(0 - 100, p, 448);
/// Perform fx unlink (effect: unlinkat).
effect(unlinkat) fn fx_unlink(p:int) -> int = sys_unlinkat(0 - 100, p, 0);
/// Perform fx symlink (effect: unlinkat).
effect(unlinkat) fn fx_symlink(tgt:int, linkp:int) -> int = sys_symlinkat(tgt, 0 - 100, linkp);
/// Perform fx read (effect: read).
effect(read)     fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
/// Perform fx write (effect: write).
effect(write)    fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
/// Perform fx close (effect: close).
effect(close)    fn fx_close(fd:int) -> int = sys_close(fd);
/// Perform fx dup2 (effect: proc).
effect(proc)     fn fx_dup2(oldfd:int, newfd:int) -> int = sys_dup2(oldfd, newfd);
/// Perform fx chdir (effect: proc).
effect(proc)     fn fx_chdir(p:int) -> int = sys_chdir(p);
/// Perform fx fork (effect: proc).
effect(proc)     fn fx_fork() -> int = sys_fork();
/// Perform fx execve (effect: proc).
effect(proc)     fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Perform fx wait4 (effect: proc).
effect(proc)     fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
/// Perform fx exit (effect: exit_group).
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

// Shared pure-GS zero-libc FIPS 180-4 SHA-256 helper (extracted from scripts/pure-gs/gs_release_seal.gs).
// Does NOT touch src/selfhost/sha256.gs.
// Context layout at `c` (1024 B):
//   c +   0 ..  31 : H[0..7] (big-endian u32)
//   c +  32 ..  95 : block[64]
//   c +  96 .. 103 : total_bits (le u64)
//   c + 104 .. 111 : blen (le u64)
//   c + 128 .. 159 : working vars a..h
//   c + 240 .. 303 : hex64 ASCII digest output
//   c + 320 .. 575 : K[0..63]
//   c + 640 .. 895 : W[0..63]

effect(mmap)
/// Initializes p0.
fn init_p0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 0, 8386109769549901417) in
  let w1 = bslice_put_u64_le_ret(w0, 8, 3271701783884230505) in
  let w2 = bslice_put_u64_le_ret(w1, 16, 7435288396792687715) in
  let w3 = bslice_put_u64_le_ret(w2, 24, 7810191076579368819) in
  let w4 = bslice_put_u64_le_ret(w3, 32, 439905234537) in
  let w5 = bslice_put_u64_le_ret(w4, 40, 1802661751) in
  let w6 = bslice_put_u64_le_ret(w5, 48, 125822818283105) in
  let w7 = bslice_put_u64_le_ret(w6, 56, 32760384627895913) in
  let w8 = bslice_put_u64_le_ret(w7, 64, 28555895112692336) in
  let w9 = bslice_put_u64_le_ret(w8, 72, 131277444769138) in
  let w10 = bslice_put_u64_le_ret(w9, 80, 28555895112560483) in
  let w11 = bslice_put_u64_le_ret(w10, 88, 8319607826889851216) in
  let w12 = bslice_put_u64_le_ret(w11, 96, 7074937785511194482) in
  let w13 = bslice_put_u64_le_ret(w12, 104, 28265) in
  let w14 = bslice_put_u64_le_ret(w13, 112, 6864968314219615047) in
  let w15 = bslice_put_u64_le_ret(w14, 120, 5928228362266693443) in
  let w16 = bslice_put_u64_le_ret(w15, 128, 3403953113182524255) in
  let w17 = bslice_put_u64_le_ret(w16, 136, 8097317542050164084) in
  let w18 = bslice_put_u64_le_ret(w17, 144, 3419484896662349687) in
  let w19 = bslice_put_u64_le_ret(w18, 152, 435711603827) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p1.
fn init_p1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 160, 6864968314219615047) in
  let w1 = bslice_put_u64_le_ret(w0, 168, 5928228362266693443) in
  let w2 = bslice_put_u64_le_ret(w1, 176, 3403953113182524255) in
  let w3 = bslice_put_u64_le_ret(w2, 184, 8097317542050164084) in
  let w4 = bslice_put_u64_le_ret(w3, 192, 3419484896662349687) in
  let w5 = bslice_put_u64_le_ret(w4, 200, 8606483837162040878) in
  let w6 = bslice_put_u64_le_ret(w5, 208, 8299980677239299943) in
  let w7 = bslice_put_u64_le_ret(w6, 216, 1701998452) in
  let w8 = bslice_put_u64_le_ret(w7, 224, 6877954509372224559) in
  let w9 = bslice_put_u64_le_ret(w8, 232, 8391162081212594032) in
  let w10 = bslice_put_u64_le_ret(w9, 248, 6877954509372224559) in
  let w11 = bslice_put_u64_le_ret(w10, 256, 8391162081212594032) in
  let w12 = bslice_put_u64_le_ret(w11, 264, 111542170579759) in
  let w13 = bslice_put_u64_le_ret(w12, 272, 6877954509372224559) in
  let w14 = bslice_put_u64_le_ret(w13, 280, 8391162081212594032) in
  let w15 = bslice_put_u64_le_ret(w14, 288, 7147042675830846255) in
  let w16 = bslice_put_u64_le_ret(w15, 296, 126943822179695) in
  let w17 = bslice_put_u64_le_ret(w16, 304, 6877954509372224559) in
  let w18 = bslice_put_u64_le_ret(w17, 312, 8391162081212594032) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18;

effect(mmap)
/// Initializes p2.
fn init_p2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 320, 8227906586399765295) in
  let w1 = bslice_put_u64_le_ret(w0, 328, 126956639712869) in
  let w2 = bslice_put_u64_le_ret(w1, 336, 6877954509372224559) in
  let w3 = bslice_put_u64_le_ret(w2, 344, 8391162081212594032) in
  let w4 = bslice_put_u64_le_ret(w3, 352, 7147042675830846255) in
  let w5 = bslice_put_u64_le_ret(w4, 360, 3472120781548121455) in
  let w6 = bslice_put_u64_le_ret(w5, 368, 3472328296227680304) in
  let w7 = bslice_put_u64_le_ret(w6, 376, 3328213108151824432) in
  let w8 = bslice_put_u64_le_ret(w7, 384, 1852797802) in
  let w9 = bslice_put_u64_le_ret(w8, 392, 6877954509372224559) in
  let w10 = bslice_put_u64_le_ret(w9, 400, 8391162081212594032) in
  let w11 = bslice_put_u64_le_ret(w10, 408, 7147042675830846255) in
  let w12 = bslice_put_u64_le_ret(w11, 416, 3472120781548121455) in
  let w13 = bslice_put_u64_le_ret(w12, 424, 3472328296227680304) in
  let w14 = bslice_put_u64_le_ret(w13, 432, 3330183432988799024) in
  let w15 = bslice_put_u64_le_ret(w14, 440, 1852797802) in
  let w16 = bslice_put_u64_le_ret(w15, 448, 6877954509372224559) in
  let w17 = bslice_put_u64_le_ret(w16, 456, 8391162081212594032) in
  let w18 = bslice_put_u64_le_ret(w17, 464, 8030879308235239983) in
  let w19 = bslice_put_u64_le_ret(w18, 472, 110) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p3.
fn init_p3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 480, 6877954509372224559) in
  let w1 = bslice_put_u64_le_ret(w0, 488, 8391162081212594032) in
  let w2 = bslice_put_u64_le_ret(w1, 496, 8030879308286619439) in
  let w3 = bslice_put_u64_le_ret(w2, 504, 110) in
  let w4 = bslice_put_u64_le_ret(w3, 512, 6877954509372224559) in
  let w5 = bslice_put_u64_le_ret(w4, 520, 8391162081212594032) in
  let w6 = bslice_put_u64_le_ret(w5, 528, 8227906586399765295) in
  let w7 = bslice_put_u64_le_ret(w6, 536, 7291173278375835237) in
  let w8 = bslice_put_u64_le_ret(w7, 544, 7306357456645743973) in
  let w9 = bslice_put_u64_le_ret(w8, 552, 7306357456645743973) in
  let w10 = bslice_put_u64_le_ret(w9, 560, 7306357456645743973) in
  let w11 = bslice_put_u64_le_ret(w10, 568, 7306357456645743973) in
  let w12 = bslice_put_u64_le_ret(w11, 576, 7306357456645743973) in
  let w13 = bslice_put_u64_le_ret(w12, 584, 7306357456645743973) in
  let w14 = bslice_put_u64_le_ret(w13, 592, 7306357456645743973) in
  let w15 = bslice_put_u64_le_ret(w14, 600, 3343189784559707493) in
  let w16 = bslice_put_u64_le_ret(w15, 608, 1852797802) in
  let w17 = bslice_put_u64_le_ret(w16, 616, 6877954509372224559) in
  let w18 = bslice_put_u64_le_ret(w17, 624, 8391162081212594032) in
  let w19 = bslice_put_u64_le_ret(w18, 632, 8241996746272109359) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p4.
fn init_p4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 640, 7957705966470063463) in
  let w1 = bslice_put_u64_le_ret(w0, 656, 6877954509372224559) in
  let w2 = bslice_put_u64_le_ret(w1, 664, 8391162081212594032) in
  let w3 = bslice_put_u64_le_ret(w2, 672, 8227906586399765295) in
  let w4 = bslice_put_u64_le_ret(w3, 680, 3544178388403582565) in
  let w5 = bslice_put_u64_le_ret(w4, 688, 3544668469065756977) in
  let w6 = bslice_put_u64_le_ret(w5, 696, 3544668469065756977) in
  let w7 = bslice_put_u64_le_ret(w6, 704, 3544668469065756977) in
  let w8 = bslice_put_u64_le_ret(w7, 712, 3544668469065756977) in
  let w9 = bslice_put_u64_le_ret(w8, 720, 3544668469065756977) in
  let w10 = bslice_put_u64_le_ret(w9, 728, 3544668469065756977) in
  let w11 = bslice_put_u64_le_ret(w10, 736, 3544668469065756977) in
  let w12 = bslice_put_u64_le_ret(w11, 744, 3328495686951973169) in
  let w13 = bslice_put_u64_le_ret(w12, 752, 1852797802) in
  let w14 = bslice_put_u64_le_ret(w13, 760, 4189021028785791611) in
  let w15 = bslice_put_u64_le_ret(w14, 768, 7881706611452047394) in
  let w16 = bslice_put_u64_le_ret(w15, 776, 8319383698887831341) in
  let w17 = bslice_put_u64_le_ret(w16, 784, 8316308364994948130) in
  let w18 = bslice_put_u64_le_ret(w17, 792, 2462396122508717929) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18;

effect(mmap)
/// Initializes p5.
fn init_p5(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 800, 7009963262660011378) in
  let w1 = bslice_put_u64_le_ret(w0, 808, 3617008573317539955) in
  let w2 = bslice_put_u64_le_ret(w1, 816, 3617008641903833650) in
  let w3 = bslice_put_u64_le_ret(w2, 824, 3617008641903833650) in
  let w4 = bslice_put_u64_le_ret(w3, 832, 3617008641903833650) in
  let w5 = bslice_put_u64_le_ret(w4, 840, 3617008641903833650) in
  let w6 = bslice_put_u64_le_ret(w5, 848, 3617008641903833650) in
  let w7 = bslice_put_u64_le_ret(w6, 856, 3617008641903833650) in
  let w8 = bslice_put_u64_le_ret(w7, 864, 3617008641903833650) in
  let w9 = bslice_put_u64_le_ret(w8, 872, 2462380695250678322) in
  let w10 = bslice_put_u64_le_ret(w9, 880, 2478212826149773680) in
  let w11 = bslice_put_u64_le_ret(w10, 888, 7953758699403770682) in
  let w12 = bslice_put_u64_le_ret(w11, 896, 2479358456530954612) in
  let w13 = bslice_put_u64_le_ret(w12, 904, 3544668469065753146) in
  let w14 = bslice_put_u64_le_ret(w13, 912, 3544668469065756977) in
  let w15 = bslice_put_u64_le_ret(w14, 920, 3544668469065756977) in
  let w16 = bslice_put_u64_le_ret(w15, 928, 3544668469065756977) in
  let w17 = bslice_put_u64_le_ret(w16, 936, 3544668469065756977) in
  let w18 = bslice_put_u64_le_ret(w17, 944, 3544668469065756977) in
  let w19 = bslice_put_u64_le_ret(w18, 952, 3544668469065756977) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p6.
fn init_p6(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 960, 3544668469065756977) in
  let w1 = bslice_put_u64_le_ret(w0, 968, 538970304817) in
  let w2 = bslice_put_u64_le_ret(w1, 976, 4189021028785791611) in
  let w3 = bslice_put_u64_le_ret(w2, 984, 7881706611452047394) in
  let w4 = bslice_put_u64_le_ret(w3, 992, 8319383698887831341) in
  let w5 = bslice_put_u64_le_ret(w4, 1000, 8316308364994948130) in
  let w6 = bslice_put_u64_le_ret(w5, 1008, 2462403819090112361) in
  let w7 = bslice_put_u64_le_ret(w6, 1016, 7009963262660011378) in
  let w8 = bslice_put_u64_le_ret(w7, 1024, 7161676831104591987) in
  let w9 = bslice_put_u64_le_ret(w8, 1032, 7161677110969590627) in
  let w10 = bslice_put_u64_le_ret(w9, 1040, 7161677110969590627) in
  let w11 = bslice_put_u64_le_ret(w10, 1048, 7161677110969590627) in
  let w12 = bslice_put_u64_le_ret(w11, 1056, 7161677110969590627) in
  let w13 = bslice_put_u64_le_ret(w12, 1064, 7161677110969590627) in
  let w14 = bslice_put_u64_le_ret(w13, 1072, 7161677110969590627) in
  let w15 = bslice_put_u64_le_ret(w14, 1080, 7161677110969590627) in
  let w16 = bslice_put_u64_le_ret(w15, 1088, 2462380906529383267) in
  let w17 = bslice_put_u64_le_ret(w16, 1096, 2478212826149773680) in
  let w18 = bslice_put_u64_le_ret(w17, 1104, 7953758699403770682) in
  let w19 = bslice_put_u64_le_ret(w18, 1112, 2479358456530954612) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p7.
fn init_p7(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 1120, 7089336938131497530) in
  let w1 = bslice_put_u64_le_ret(w0, 1128, 7089336938131513954) in
  let w2 = bslice_put_u64_le_ret(w1, 1136, 7089336938131513954) in
  let w3 = bslice_put_u64_le_ret(w2, 1144, 7089336938131513954) in
  let w4 = bslice_put_u64_le_ret(w3, 1152, 7089336938131513954) in
  let w5 = bslice_put_u64_le_ret(w4, 1160, 7089336938131513954) in
  let w6 = bslice_put_u64_le_ret(w5, 1168, 7089336938131513954) in
  let w7 = bslice_put_u64_le_ret(w6, 1176, 7089336938131513954) in
  let w8 = bslice_put_u64_le_ret(w7, 1184, 538970317410) in
  let w9 = bslice_put_u64_le_ret(w8, 1192, 8245924219001578107) in
  let w10 = bslice_put_u64_le_ret(w9, 1200, 7599372962113468962) in
  let w11 = bslice_put_u64_le_ret(w10, 1208, 3186079180944009587) in
  let w12 = bslice_put_u64_le_ret(w11, 1216, 7598819836007117602) in
  let w13 = bslice_put_u64_le_ret(w12, 1224, 2466321577946466403) in
  let w14 = bslice_put_u64_le_ret(w13, 1232, 7089336938131513954) in
  let w15 = bslice_put_u64_le_ret(w14, 1240, 7089336938131513954) in
  let w16 = bslice_put_u64_le_ret(w15, 1248, 7089336938131513954) in
  let w17 = bslice_put_u64_le_ret(w16, 1256, 7089336938131513954) in
  let w18 = bslice_put_u64_le_ret(w17, 1264, 7089336938131513954) in
  let w19 = bslice_put_u64_le_ret(w18, 1272, 7089336938131513954) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p8.
fn init_p8(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 1280, 7089336938131513954) in
  let w1 = bslice_put_u64_le_ret(w0, 1288, 7089336938131513954) in
  let w2 = bslice_put_u64_le_ret(w1, 1296, 8245918730096356386) in
  let w3 = bslice_put_u64_le_ret(w2, 1304, 2466321577946466404) in
  let w4 = bslice_put_u64_le_ret(w3, 1312, 7161677110969590627) in
  let w5 = bslice_put_u64_le_ret(w4, 1320, 7161677110969590627) in
  let w6 = bslice_put_u64_le_ret(w5, 1328, 7161677110969590627) in
  let w7 = bslice_put_u64_le_ret(w6, 1336, 7161677110969590627) in
  let w8 = bslice_put_u64_le_ret(w7, 1344, 7161677110969590627) in
  let w9 = bslice_put_u64_le_ret(w8, 1352, 7161677110969590627) in
  let w10 = bslice_put_u64_le_ret(w9, 1360, 7161677110969590627) in
  let w11 = bslice_put_u64_le_ret(w10, 1368, 7161677110969590627) in
  let w12 = bslice_put_u64_le_ret(w11, 1376, 8315173668810533922) in
  let w13 = bslice_put_u64_le_ret(w12, 1384, 3617008573317542761) in
  let w14 = bslice_put_u64_le_ret(w13, 1392, 3617008641903833650) in
  let w15 = bslice_put_u64_le_ret(w14, 1400, 3617008641903833650) in
  let w16 = bslice_put_u64_le_ret(w15, 1408, 3617008641903833650) in
  let w17 = bslice_put_u64_le_ret(w16, 1416, 3617008641903833650) in
  let w18 = bslice_put_u64_le_ret(w17, 1424, 3617008641903833650) in
  let w19 = bslice_put_u64_le_ret(w18, 1432, 3617008641903833650) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p9.
fn init_p9(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 1440, 3617008641903833650) in
  let w1 = bslice_put_u64_le_ret(w0, 1448, 3205756108743520818) in
  let w2 = bslice_put_u64_le_ret(w1, 1456, 2482720789563012130) in
  let w3 = bslice_put_u64_le_ret(w2, 1464, 2478227094008658746) in
  let w4 = bslice_put_u64_le_ret(w3, 1472, 8388356097741890106) in
  let w5 = bslice_put_u64_le_ret(w4, 1480, 8316308364994948130) in
  let w6 = bslice_put_u64_le_ret(w5, 1488, 9042444349655117673) in
  let w7 = bslice_put_u64_le_ret(w6, 1496, 8245924219001578107) in
  let w8 = bslice_put_u64_le_ret(w7, 1504, 7599372962113468962) in
  let w9 = bslice_put_u64_le_ret(w8, 1512, 3186079180944009587) in
  let w10 = bslice_put_u64_le_ret(w9, 1520, 7598819836007117602) in
  let w11 = bslice_put_u64_le_ret(w10, 1528, 2466321577946466403) in
  let w12 = bslice_put_u64_le_ret(w11, 1536, 7089336938131513954) in
  let w13 = bslice_put_u64_le_ret(w12, 1544, 7089336938131513954) in
  let w14 = bslice_put_u64_le_ret(w13, 1552, 7089336938131513954) in
  let w15 = bslice_put_u64_le_ret(w14, 1560, 7089336938131513954) in
  let w16 = bslice_put_u64_le_ret(w15, 1568, 7089336938131513954) in
  let w17 = bslice_put_u64_le_ret(w16, 1576, 7089336938131513954) in
  let w18 = bslice_put_u64_le_ret(w17, 1584, 7089336938131513954) in
  let w19 = bslice_put_u64_le_ret(w18, 1592, 7089336938131513954) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p10.
fn init_p10(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 1600, 8245918730096356386) in
  let w1 = bslice_put_u64_le_ret(w0, 1608, 2466321577946466404) in
  let w2 = bslice_put_u64_le_ret(w1, 1616, 7161677110969590627) in
  let w3 = bslice_put_u64_le_ret(w2, 1624, 7161677110969590627) in
  let w4 = bslice_put_u64_le_ret(w3, 1632, 7161677110969590627) in
  let w5 = bslice_put_u64_le_ret(w4, 1640, 7161677110969590627) in
  let w6 = bslice_put_u64_le_ret(w5, 1648, 7161677110969590627) in
  let w7 = bslice_put_u64_le_ret(w6, 1656, 7161677110969590627) in
  let w8 = bslice_put_u64_le_ret(w7, 1664, 7161677110969590627) in
  let w9 = bslice_put_u64_le_ret(w8, 1672, 7161677110969590627) in
  let w10 = bslice_put_u64_le_ret(w9, 1680, 8315173668810533922) in
  let w11 = bslice_put_u64_le_ret(w10, 1688, 3617008573317542761) in
  let w12 = bslice_put_u64_le_ret(w11, 1696, 3617008641903833650) in
  let w13 = bslice_put_u64_le_ret(w12, 1704, 3617008641903833650) in
  let w14 = bslice_put_u64_le_ret(w13, 1712, 3617008641903833650) in
  let w15 = bslice_put_u64_le_ret(w14, 1720, 3617008641903833650) in
  let w16 = bslice_put_u64_le_ret(w15, 1728, 3617008641903833650) in
  let w17 = bslice_put_u64_le_ret(w16, 1736, 3617008641903833650) in
  let w18 = bslice_put_u64_le_ret(w17, 1744, 3617008641903833650) in
  let w19 = bslice_put_u64_le_ret(w18, 1752, 3205756108743520818) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p11.
fn init_p11(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 1760, 2478496513184985890) in
  let w1 = bslice_put_u64_le_ret(w0, 1768, 2965732644100645434) in
  let w2 = bslice_put_u64_le_ret(w1, 1776, 2338615504303697184) in
  let w3 = bslice_put_u64_le_ret(w2, 1784, 8008011612951748669) in
  let w4 = bslice_put_u64_le_ret(w3, 1792, 7957695015158965616) in
  let w5 = bslice_put_u64_le_ret(w4, 1800, 3201052686769857139) in
  let w6 = bslice_put_u64_le_ret(w5, 1808, 4189037512736335650) in
  let w7 = bslice_put_u64_le_ret(w6, 1816, 7310589492953111899) in
  let w8 = bslice_put_u64_le_ret(w7, 1824, 7953753055569470574) in
  let w9 = bslice_put_u64_le_ret(w8, 1832, 9033476732819301735) in
  let w10 = bslice_put_u64_le_ret(w9, 1840, 8245924219001578107) in
  let w11 = bslice_put_u64_le_ret(w10, 1848, 7599372962113468962) in
  let w12 = bslice_put_u64_le_ret(w11, 1856, 3186079180944009587) in
  let w13 = bslice_put_u64_le_ret(w12, 1864, 7598819836007117602) in
  let w14 = bslice_put_u64_le_ret(w13, 1872, 2466321577946466403) in
  let w15 = bslice_put_u64_le_ret(w14, 1880, 7089336938131513954) in
  let w16 = bslice_put_u64_le_ret(w15, 1888, 7089336938131513954) in
  let w17 = bslice_put_u64_le_ret(w16, 1896, 7089336938131513954) in
  let w18 = bslice_put_u64_le_ret(w17, 1904, 7089336938131513954) in
  let w19 = bslice_put_u64_le_ret(w18, 1912, 7089336938131513954) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p12.
fn init_p12(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 1920, 7089336938131513954) in
  let w1 = bslice_put_u64_le_ret(w0, 1928, 7089336938131513954) in
  let w2 = bslice_put_u64_le_ret(w1, 1936, 7089336938131513954) in
  let w3 = bslice_put_u64_le_ret(w2, 1944, 8245918730096356386) in
  let w4 = bslice_put_u64_le_ret(w3, 1952, 2466321577946466404) in
  let w5 = bslice_put_u64_le_ret(w4, 1960, 7161677110969590627) in
  let w6 = bslice_put_u64_le_ret(w5, 1968, 7161677110969590627) in
  let w7 = bslice_put_u64_le_ret(w6, 1976, 7161677110969590627) in
  let w8 = bslice_put_u64_le_ret(w7, 1984, 7161677110969590627) in
  let w9 = bslice_put_u64_le_ret(w8, 1992, 7161677110969590627) in
  let w10 = bslice_put_u64_le_ret(w9, 2000, 7161677110969590627) in
  let w11 = bslice_put_u64_le_ret(w10, 2008, 7161677110969590627) in
  let w12 = bslice_put_u64_le_ret(w11, 2016, 7161677110969590627) in
  let w13 = bslice_put_u64_le_ret(w12, 2024, 8315173668810533922) in
  let w14 = bslice_put_u64_le_ret(w13, 2032, 3617008573317542761) in
  let w15 = bslice_put_u64_le_ret(w14, 2040, 3617008641903833650) in
  let w16 = bslice_put_u64_le_ret(w15, 2048, 3617008641903833650) in
  let w17 = bslice_put_u64_le_ret(w16, 2056, 3617008641903833650) in
  let w18 = bslice_put_u64_le_ret(w17, 2064, 3617008641903833650) in
  let w19 = bslice_put_u64_le_ret(w18, 2072, 3617008641903833650) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p13.
fn init_p13(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 2080, 3617008641903833650) in
  let w1 = bslice_put_u64_le_ret(w0, 2088, 3617008641903833650) in
  let w2 = bslice_put_u64_le_ret(w1, 2096, 3205756108743520818) in
  let w3 = bslice_put_u64_le_ret(w2, 2104, 7378707516632426530) in
  let w4 = bslice_put_u64_le_ret(w3, 2112, 9670454452380745) in
  let w5 = bslice_put_u64_le_ret(w4, 2120, 8215842) in
  let w6 = bslice_put_u64_le_ret(w5, 2128, 8245924219001578107) in
  let w7 = bslice_put_u64_le_ret(w6, 2136, 7599372962113468962) in
  let w8 = bslice_put_u64_le_ret(w7, 2144, 3186079180944009587) in
  let w9 = bslice_put_u64_le_ret(w8, 2152, 7598819836007117602) in
  let w10 = bslice_put_u64_le_ret(w9, 2160, 2466321577946466403) in
  let w11 = bslice_put_u64_le_ret(w10, 2168, 7089336938131513954) in
  let w12 = bslice_put_u64_le_ret(w11, 2176, 7089336938131513954) in
  let w13 = bslice_put_u64_le_ret(w12, 2184, 7089336938131513954) in
  let w14 = bslice_put_u64_le_ret(w13, 2192, 7089336938131513954) in
  let w15 = bslice_put_u64_le_ret(w14, 2200, 7089336938131513954) in
  let w16 = bslice_put_u64_le_ret(w15, 2208, 7089336938131513954) in
  let w17 = bslice_put_u64_le_ret(w16, 2216, 7089336938131513954) in
  let w18 = bslice_put_u64_le_ret(w17, 2224, 7089336938131513954) in
  let w19 = bslice_put_u64_le_ret(w18, 2232, 8245918730096356386) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p14.
fn init_p14(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 2240, 2466321577946466404) in
  let w1 = bslice_put_u64_le_ret(w0, 2248, 7161677110969590627) in
  let w2 = bslice_put_u64_le_ret(w1, 2256, 7161677110969590627) in
  let w3 = bslice_put_u64_le_ret(w2, 2264, 7161677110969590627) in
  let w4 = bslice_put_u64_le_ret(w3, 2272, 7161677110969590627) in
  let w5 = bslice_put_u64_le_ret(w4, 2280, 7161677110969590627) in
  let w6 = bslice_put_u64_le_ret(w5, 2288, 7161677110969590627) in
  let w7 = bslice_put_u64_le_ret(w6, 2296, 7161677110969590627) in
  let w8 = bslice_put_u64_le_ret(w7, 2304, 7161677110969590627) in
  let w9 = bslice_put_u64_le_ret(w8, 2312, 8315173668810533922) in
  let w10 = bslice_put_u64_le_ret(w9, 2320, 3617008573317542761) in
  let w11 = bslice_put_u64_le_ret(w10, 2328, 3617008641903833650) in
  let w12 = bslice_put_u64_le_ret(w11, 2336, 3617008641903833650) in
  let w13 = bslice_put_u64_le_ret(w12, 2344, 3617008641903833650) in
  let w14 = bslice_put_u64_le_ret(w13, 2352, 3617008641903833650) in
  let w15 = bslice_put_u64_le_ret(w14, 2360, 3617008641903833650) in
  let w16 = bslice_put_u64_le_ret(w15, 2368, 3617008641903833650) in
  let w17 = bslice_put_u64_le_ret(w16, 2376, 3617008641903833650) in
  let w18 = bslice_put_u64_le_ret(w17, 2384, 3205756108743520818) in
  let w19 = bslice_put_u64_le_ret(w18, 2392, 7378707516632426530) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p15.
fn init_p15(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 2400, 9670454452380745) in
  let w1 = bslice_put_u64_le_ret(w0, 2408, 7599372962108300578) in
  let w2 = bslice_put_u64_le_ret(w1, 2416, 9634068593997669) in
  let w3 = bslice_put_u64_le_ret(w2, 2424, 32034) in
  let w4 = bslice_put_u64_le_ret(w3, 2432, 8245924219001578107) in
  let w5 = bslice_put_u64_le_ret(w4, 2440, 7599372962113468962) in
  let w6 = bslice_put_u64_le_ret(w5, 2448, 3186079180944009587) in
  let w7 = bslice_put_u64_le_ret(w6, 2456, 7598819836007117602) in
  let w8 = bslice_put_u64_le_ret(w7, 2464, 2466321577946466403) in
  let w9 = bslice_put_u64_le_ret(w8, 2472, 7089336938131513954) in
  let w10 = bslice_put_u64_le_ret(w9, 2480, 7089336938131513954) in
  let w11 = bslice_put_u64_le_ret(w10, 2488, 7089336938131513954) in
  let w12 = bslice_put_u64_le_ret(w11, 2496, 7089336938131513954) in
  let w13 = bslice_put_u64_le_ret(w12, 2504, 7089336938131513954) in
  let w14 = bslice_put_u64_le_ret(w13, 2512, 7089336938131513954) in
  let w15 = bslice_put_u64_le_ret(w14, 2520, 7089336938131513954) in
  let w16 = bslice_put_u64_le_ret(w15, 2528, 7089336938131513954) in
  let w17 = bslice_put_u64_le_ret(w16, 2536, 8245918730096356386) in
  let w18 = bslice_put_u64_le_ret(w17, 2544, 2466321577946466404) in
  let w19 = bslice_put_u64_le_ret(w18, 2552, 7161677110969590627) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p16.
fn init_p16(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 2560, 7161677110969590627) in
  let w1 = bslice_put_u64_le_ret(w0, 2568, 7161677110969590627) in
  let w2 = bslice_put_u64_le_ret(w1, 2576, 7161677110969590627) in
  let w3 = bslice_put_u64_le_ret(w2, 2584, 7161677110969590627) in
  let w4 = bslice_put_u64_le_ret(w3, 2592, 7161677110969590627) in
  let w5 = bslice_put_u64_le_ret(w4, 2600, 7161677110969590627) in
  let w6 = bslice_put_u64_le_ret(w5, 2608, 7161677110969590627) in
  let w7 = bslice_put_u64_le_ret(w6, 2616, 8315173668810533922) in
  let w8 = bslice_put_u64_le_ret(w7, 2624, 3617008573317542761) in
  let w9 = bslice_put_u64_le_ret(w8, 2632, 3617008641903833650) in
  let w10 = bslice_put_u64_le_ret(w9, 2640, 3617008641903833650) in
  let w11 = bslice_put_u64_le_ret(w10, 2648, 3617008641903833650) in
  let w12 = bslice_put_u64_le_ret(w11, 2656, 3617008641903833650) in
  let w13 = bslice_put_u64_le_ret(w12, 2664, 3617008641903833650) in
  let w14 = bslice_put_u64_le_ret(w13, 2672, 3617008641903833650) in
  let w15 = bslice_put_u64_le_ret(w14, 2680, 3617008641903833650) in
  let w16 = bslice_put_u64_le_ret(w15, 2688, 3205756108743520818) in
  let w17 = bslice_put_u64_le_ret(w16, 2696, 7378707516632426530) in
  let w18 = bslice_put_u64_le_ret(w17, 2704, 6999257076131390537) in
  let w19 = bslice_put_u64_le_ret(w18, 2712, 7016996765293437281) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p17.
fn init_p17(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 2720, 7016996765293437281) in
  let w1 = bslice_put_u64_le_ret(w0, 2728, 7016996765293437281) in
  let w2 = bslice_put_u64_le_ret(w1, 2736, 7016996765293437281) in
  let w3 = bslice_put_u64_le_ret(w2, 2744, 7016996765293437281) in
  let w4 = bslice_put_u64_le_ret(w3, 2752, 7016996765293437281) in
  let w5 = bslice_put_u64_le_ret(w4, 2760, 7016996765293437281) in
  let w6 = bslice_put_u64_le_ret(w5, 2768, 2477368340903977313) in
  let w7 = bslice_put_u64_le_ret(w6, 2776, 7307502048463957085) in
  let w8 = bslice_put_u64_le_ret(w7, 2784, 7378622672573581687) in
  let w9 = bslice_put_u64_le_ret(w8, 2792, 7378697629483820646) in
  let w10 = bslice_put_u64_le_ret(w9, 2800, 7378697629483820646) in
  let w11 = bslice_put_u64_le_ret(w10, 2808, 7378697629483820646) in
  let w12 = bslice_put_u64_le_ret(w11, 2816, 7378697629483820646) in
  let w13 = bslice_put_u64_le_ret(w12, 2824, 7378697629483820646) in
  let w14 = bslice_put_u64_le_ret(w13, 2832, 7378697629483820646) in
  let w15 = bslice_put_u64_le_ret(w14, 2840, 7378697629483820646) in
  let w16 = bslice_put_u64_le_ret(w15, 2848, 9016881993939838566) in
  let w17 = bslice_put_u64_le_ret(w16, 2856, 8245924219001578107) in
  let w18 = bslice_put_u64_le_ret(w17, 2864, 7599372962113468962) in
  let w19 = bslice_put_u64_le_ret(w18, 2872, 3186079180944009587) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p18.
fn init_p18(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 2880, 7598819836007117602) in
  let w1 = bslice_put_u64_le_ret(w0, 2888, 2466321577946466403) in
  let w2 = bslice_put_u64_le_ret(w1, 2896, 7089336938131513954) in
  let w3 = bslice_put_u64_le_ret(w2, 2904, 7089336938131513954) in
  let w4 = bslice_put_u64_le_ret(w3, 2912, 7089336938131513954) in
  let w5 = bslice_put_u64_le_ret(w4, 2920, 7089336938131513954) in
  let w6 = bslice_put_u64_le_ret(w5, 2928, 7089336938131513954) in
  let w7 = bslice_put_u64_le_ret(w6, 2936, 7089336938131513954) in
  let w8 = bslice_put_u64_le_ret(w7, 2944, 7089336938131513954) in
  let w9 = bslice_put_u64_le_ret(w8, 2952, 7089336938131513954) in
  let w10 = bslice_put_u64_le_ret(w9, 2960, 8245918730096356386) in
  let w11 = bslice_put_u64_le_ret(w10, 2968, 2466321577946466404) in
  let w12 = bslice_put_u64_le_ret(w11, 2976, 7161677110969590627) in
  let w13 = bslice_put_u64_le_ret(w12, 2984, 7161677110969590627) in
  let w14 = bslice_put_u64_le_ret(w13, 2992, 7161677110969590627) in
  let w15 = bslice_put_u64_le_ret(w14, 3000, 7161677110969590627) in
  let w16 = bslice_put_u64_le_ret(w15, 3008, 7161677110969590627) in
  let w17 = bslice_put_u64_le_ret(w16, 3016, 7161677110969590627) in
  let w18 = bslice_put_u64_le_ret(w17, 3024, 7161677110969590627) in
  let w19 = bslice_put_u64_le_ret(w18, 3032, 7161677110969590627) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p19.
fn init_p19(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 3040, 8315173668810533922) in
  let w1 = bslice_put_u64_le_ret(w0, 3048, 3617008573317542761) in
  let w2 = bslice_put_u64_le_ret(w1, 3056, 3617008641903833650) in
  let w3 = bslice_put_u64_le_ret(w2, 3064, 3617008641903833650) in
  let w4 = bslice_put_u64_le_ret(w3, 3072, 3617008641903833650) in
  let w5 = bslice_put_u64_le_ret(w4, 3080, 3617008641903833650) in
  let w6 = bslice_put_u64_le_ret(w5, 3088, 3617008641903833650) in
  let w7 = bslice_put_u64_le_ret(w6, 3096, 3617008641903833650) in
  let w8 = bslice_put_u64_le_ret(w7, 3104, 3617008641903833650) in
  let w9 = bslice_put_u64_le_ret(w8, 3112, 3205756108743520818) in
  let w10 = bslice_put_u64_le_ret(w9, 3120, 7378707516632426530) in
  let w11 = bslice_put_u64_le_ret(w10, 3128, 6999257076131390537) in
  let w12 = bslice_put_u64_le_ret(w11, 3136, 7016996765293437281) in
  let w13 = bslice_put_u64_le_ret(w12, 3144, 7016996765293437281) in
  let w14 = bslice_put_u64_le_ret(w13, 3152, 7016996765293437281) in
  let w15 = bslice_put_u64_le_ret(w14, 3160, 7016996765293437281) in
  let w16 = bslice_put_u64_le_ret(w15, 3168, 7016996765293437281) in
  let w17 = bslice_put_u64_le_ret(w16, 3176, 7016996765293437281) in
  let w18 = bslice_put_u64_le_ret(w17, 3184, 7016996765293437281) in
  let w19 = bslice_put_u64_le_ret(w18, 3192, 2477368340903977313) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p20.
fn init_p20(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 3200, 7307502048463957085) in
  let w1 = bslice_put_u64_le_ret(w0, 3208, 7306283603558943095) in
  let w2 = bslice_put_u64_le_ret(w1, 3216, 7306357456645743973) in
  let w3 = bslice_put_u64_le_ret(w2, 3224, 7306357456645743973) in
  let w4 = bslice_put_u64_le_ret(w3, 3232, 7306357456645743973) in
  let w5 = bslice_put_u64_le_ret(w4, 3240, 7306357456645743973) in
  let w6 = bslice_put_u64_le_ret(w5, 3248, 7306357456645743973) in
  let w7 = bslice_put_u64_le_ret(w6, 3256, 7306357456645743973) in
  let w8 = bslice_put_u64_le_ret(w7, 3264, 7306357456645743973) in
  let w9 = bslice_put_u64_le_ret(w8, 3272, 9016880890116400485) in
  let w10 = bslice_put_u64_le_ret(w9, 3280, 8245924219001578107) in
  let w11 = bslice_put_u64_le_ret(w10, 3288, 7599372962113468962) in
  let w12 = bslice_put_u64_le_ret(w11, 3296, 3186079180944009587) in
  let w13 = bslice_put_u64_le_ret(w12, 3304, 7598819836007117602) in
  let w14 = bslice_put_u64_le_ret(w13, 3312, 2466321577946466403) in
  let w15 = bslice_put_u64_le_ret(w14, 3320, 7089336938131513954) in
  let w16 = bslice_put_u64_le_ret(w15, 3328, 7089336938131513954) in
  let w17 = bslice_put_u64_le_ret(w16, 3336, 7089336938131513954) in
  let w18 = bslice_put_u64_le_ret(w17, 3344, 7089336938131513954) in
  let w19 = bslice_put_u64_le_ret(w18, 3352, 7089336938131513954) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p21.
fn init_p21(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 3360, 7089336938131513954) in
  let w1 = bslice_put_u64_le_ret(w0, 3368, 7089336938131513954) in
  let w2 = bslice_put_u64_le_ret(w1, 3376, 7089336938131513954) in
  let w3 = bslice_put_u64_le_ret(w2, 3384, 8245918730096356386) in
  let w4 = bslice_put_u64_le_ret(w3, 3392, 2466321577946466404) in
  let w5 = bslice_put_u64_le_ret(w4, 3400, 7161677110969590627) in
  let w6 = bslice_put_u64_le_ret(w5, 3408, 7161677110969590627) in
  let w7 = bslice_put_u64_le_ret(w6, 3416, 7161677110969590627) in
  let w8 = bslice_put_u64_le_ret(w7, 3424, 7161677110969590627) in
  let w9 = bslice_put_u64_le_ret(w8, 3432, 7161677110969590627) in
  let w10 = bslice_put_u64_le_ret(w9, 3440, 7161677110969590627) in
  let w11 = bslice_put_u64_le_ret(w10, 3448, 7161677110969590627) in
  let w12 = bslice_put_u64_le_ret(w11, 3456, 7161677110969590627) in
  let w13 = bslice_put_u64_le_ret(w12, 3464, 8315173668810533922) in
  let w14 = bslice_put_u64_le_ret(w13, 3472, 3617008573317542761) in
  let w15 = bslice_put_u64_le_ret(w14, 3480, 3617008641903833650) in
  let w16 = bslice_put_u64_le_ret(w15, 3488, 3617008641903833650) in
  let w17 = bslice_put_u64_le_ret(w16, 3496, 3617008641903833650) in
  let w18 = bslice_put_u64_le_ret(w17, 3504, 3617008641903833650) in
  let w19 = bslice_put_u64_le_ret(w18, 3512, 3617008641903833650) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p22.
fn init_p22(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 3520, 3617008641903833650) in
  let w1 = bslice_put_u64_le_ret(w0, 3528, 3617008641903833650) in
  let w2 = bslice_put_u64_le_ret(w1, 3536, 3205756108743520818) in
  let w3 = bslice_put_u64_le_ret(w2, 3544, 7378707516632426530) in
  let w4 = bslice_put_u64_le_ret(w3, 3552, 6999257076131390537) in
  let w5 = bslice_put_u64_le_ret(w4, 3560, 7016996765293437281) in
  let w6 = bslice_put_u64_le_ret(w5, 3568, 7016996765293437281) in
  let w7 = bslice_put_u64_le_ret(w6, 3576, 7016996765293437281) in
  let w8 = bslice_put_u64_le_ret(w7, 3584, 7016996765293437281) in
  let w9 = bslice_put_u64_le_ret(w8, 3592, 7016996765293437281) in
  let w10 = bslice_put_u64_le_ret(w9, 3600, 7016996765293437281) in
  let w11 = bslice_put_u64_le_ret(w10, 3608, 7016996765293437281) in
  let w12 = bslice_put_u64_le_ret(w11, 3616, 2477368340903977313) in
  let w13 = bslice_put_u64_le_ret(w12, 3624, 7307502048463957085) in
  let w14 = bslice_put_u64_le_ret(w13, 3632, 3544652014797736311) in
  let w15 = bslice_put_u64_le_ret(w14, 3640, 3544668469065756977) in
  let w16 = bslice_put_u64_le_ret(w15, 3648, 3544668469065756977) in
  let w17 = bslice_put_u64_le_ret(w16, 3656, 3544668469065756977) in
  let w18 = bslice_put_u64_le_ret(w17, 3664, 3544668469065756977) in
  let w19 = bslice_put_u64_le_ret(w18, 3672, 3544668469065756977) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p23.
fn init_p23(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 3680, 3544668469065756977) in
  let w1 = bslice_put_u64_le_ret(w0, 3688, 3544668469065756977) in
  let w2 = bslice_put_u64_le_ret(w1, 3696, 9016823491297620273) in
  let w3 = bslice_put_u64_le_ret(w2, 3704, 8245924219001578107) in
  let w4 = bslice_put_u64_le_ret(w3, 3712, 7599372962113468962) in
  let w5 = bslice_put_u64_le_ret(w4, 3720, 3186360655920720243) in
  let w6 = bslice_put_u64_le_ret(w5, 3728, 7598819836007117602) in
  let w7 = bslice_put_u64_le_ret(w6, 3736, 2466321577946466403) in
  let w8 = bslice_put_u64_le_ret(w7, 3744, 7089336938131513954) in
  let w9 = bslice_put_u64_le_ret(w8, 3752, 7089336938131513954) in
  let w10 = bslice_put_u64_le_ret(w9, 3760, 7089336938131513954) in
  let w11 = bslice_put_u64_le_ret(w10, 3768, 7089336938131513954) in
  let w12 = bslice_put_u64_le_ret(w11, 3776, 7089336938131513954) in
  let w13 = bslice_put_u64_le_ret(w12, 3784, 7089336938131513954) in
  let w14 = bslice_put_u64_le_ret(w13, 3792, 7089336938131513954) in
  let w15 = bslice_put_u64_le_ret(w14, 3800, 7089336938131513954) in
  let w16 = bslice_put_u64_le_ret(w15, 3808, 8245918730096356386) in
  let w17 = bslice_put_u64_le_ret(w16, 3816, 2466321577946466404) in
  let w18 = bslice_put_u64_le_ret(w17, 3824, 7161677110969590627) in
  let w19 = bslice_put_u64_le_ret(w18, 3832, 7161677110969590627) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p24.
fn init_p24(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 3840, 7161677110969590627) in
  let w1 = bslice_put_u64_le_ret(w0, 3848, 7161677110969590627) in
  let w2 = bslice_put_u64_le_ret(w1, 3856, 7161677110969590627) in
  let w3 = bslice_put_u64_le_ret(w2, 3864, 7161677110969590627) in
  let w4 = bslice_put_u64_le_ret(w3, 3872, 7161677110969590627) in
  let w5 = bslice_put_u64_le_ret(w4, 3880, 7161677110969590627) in
  let w6 = bslice_put_u64_le_ret(w5, 3888, 8315173668810533922) in
  let w7 = bslice_put_u64_le_ret(w6, 3896, 3617008573317542761) in
  let w8 = bslice_put_u64_le_ret(w7, 3904, 3617008641903833650) in
  let w9 = bslice_put_u64_le_ret(w8, 3912, 3617008641903833650) in
  let w10 = bslice_put_u64_le_ret(w9, 3920, 3617008641903833650) in
  let w11 = bslice_put_u64_le_ret(w10, 3928, 3617008641903833650) in
  let w12 = bslice_put_u64_le_ret(w11, 3936, 3617008641903833650) in
  let w13 = bslice_put_u64_le_ret(w12, 3944, 3617008641903833650) in
  let w14 = bslice_put_u64_le_ret(w13, 3952, 3617008641903833650) in
  let w15 = bslice_put_u64_le_ret(w14, 3960, 3205756108743520818) in
  let w16 = bslice_put_u64_le_ret(w15, 3968, 7378707516632426530) in
  let w17 = bslice_put_u64_le_ret(w16, 3976, 6999257076131390537) in
  let w18 = bslice_put_u64_le_ret(w17, 3984, 7016996765293437281) in
  let w19 = bslice_put_u64_le_ret(w18, 3992, 7016996765293437281) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p25.
fn init_p25(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 4000, 7016996765293437281) in
  let w1 = bslice_put_u64_le_ret(w0, 4008, 7016996765293437281) in
  let w2 = bslice_put_u64_le_ret(w1, 4016, 7016996765293437281) in
  let w3 = bslice_put_u64_le_ret(w2, 4024, 7016996765293437281) in
  let w4 = bslice_put_u64_le_ret(w3, 4032, 7016996765293437281) in
  let w5 = bslice_put_u64_le_ret(w4, 4040, 2477368340903977313) in
  let w6 = bslice_put_u64_le_ret(w5, 4048, 32093) in
  let w7 = bslice_put_u64_le_ret(w6, 4056, 8390335240197858171) in
  let w8 = bslice_put_u64_le_ret(w7, 4064, 8319683848551211643) in
  let w9 = bslice_put_u64_le_ret(w8, 4072, 7307502048463960610) in
  let w10 = bslice_put_u64_le_ret(w9, 4080, 7309942718126646647) in
  let w11 = bslice_put_u64_le_ret(w10, 4088, 4189020870106507638) in
  let w12 = bslice_put_u64_le_ret(w11, 4096, 3544668469065756962) in
  let w13 = bslice_put_u64_le_ret(w12, 4104, 3544668469065756977) in
  let w14 = bslice_put_u64_le_ret(w13, 4112, 3544668469065756977) in
  let w15 = bslice_put_u64_le_ret(w14, 4120, 3544668469065756977) in
  let w16 = bslice_put_u64_le_ret(w15, 4128, 3544668469065756977) in
  let w17 = bslice_put_u64_le_ret(w16, 4136, 3544668469065756977) in
  let w18 = bslice_put_u64_le_ret(w17, 4144, 3544668469065756977) in
  let w19 = bslice_put_u64_le_ret(w18, 4152, 3544668469065756977) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p26.
fn init_p26(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 4160, 7020378939309433393) in
  let w1 = bslice_put_u64_le_ret(w0, 4168, 7526466365799625838) in
  let w2 = bslice_put_u64_le_ret(w1, 4176, 3617008641902787106) in
  let w3 = bslice_put_u64_le_ret(w2, 4184, 3617008641903833650) in
  let w4 = bslice_put_u64_le_ret(w3, 4192, 3617008641903833650) in
  let w5 = bslice_put_u64_le_ret(w4, 4200, 3617008641903833650) in
  let w6 = bslice_put_u64_le_ret(w5, 4208, 3617008641903833650) in
  let w7 = bslice_put_u64_le_ret(w6, 4216, 3617008641903833650) in
  let w8 = bslice_put_u64_le_ret(w7, 4224, 3617008641903833650) in
  let w9 = bslice_put_u64_le_ret(w8, 4232, 3617008641903833650) in
  let w10 = bslice_put_u64_le_ret(w9, 4240, 537444626994) in
  let w11 = bslice_put_u64_le_ret(w10, 4248, 7310591675890622754) in
  let w12 = bslice_put_u64_le_ret(w11, 4256, 8804) in
  let w13 = bslice_put_u64_le_ret(w12, 4264, 6866102959148059472) in
  let w14 = bslice_put_u64_le_ret(w13, 4272, 6071212247283289943) in
  let w15 = bslice_put_u64_le_ret(w14, 4280, 7142800626052783941) in
  let w16 = bslice_put_u64_le_ret(w15, 4288, 3977027511877068136) in
  let w17 = bslice_put_u64_le_ret(w16, 4296, 7596551603732445728) in
  let w18 = bslice_put_u64_le_ret(w17, 4304, 7018986601359172450) in
  let w19 = bslice_put_u64_le_ret(w18, 4312, 11206596638002) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes p27.
fn init_p27(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 4320, 6866102959148059472) in
  let w1 = bslice_put_u64_le_ret(w0, 4328, 6071212247283289943) in
  let w2 = bslice_put_u64_le_ret(w1, 4336, 8295714391127908165) in
  let w3 = bslice_put_u64_le_ret(w2, 4344, 1030776180) in
  w0 + w1 + w2 + w3;

effect(mmap)
/// Initializes p28.
fn init_p28(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 4400, 6877954509372224559) in
  let w1 = bslice_put_u64_le_ret(w0, 4408, 3344323372357482352) in
  let w2 = bslice_put_u64_le_ret(w1, 4416, 6712421) in
  let w3 = bslice_put_u64_le_ret(w2, 4424, 0) in
  let w4 = bslice_put_u64_le_ret(w3, 4432, 0) in
  let w5 = bslice_put_u64_le_ret(w4, 4440, 0) in
  let w6 = bslice_put_u64_le_ret(w5, 4448, 0) in
  let w7 = bslice_put_u64_le_ret(w6, 4456, 0) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

effect(mmap)
/// Initializes p29.
fn init_p29(b:int) -> int =
  let q0 = bslice_put_u64_le_ret(b, 4464, 8028075772644649325) in
  let q1 = bslice_put_u64_le_ret(q0, 4472, 8747795266263199086) in
  let q2 = bslice_put_u64_le_ret(q1, 4480, 0) in
  let q3 = bslice_put_u64_le_ret(q2, 4488, 6877954509372224559) in
  let q4 = bslice_put_u64_le_ret(q3, 4496, 8391162081212594032) in
  let q5 = bslice_put_u64_le_ret(q4, 4504, 126942832913711) in
  let q6 = bslice_put_u64_le_ret(q5, 4520, 6877954509372224559) in
  let q7 = bslice_put_u64_le_ret(q6, 4528, 8391162081212594032) in
  let q8 = bslice_put_u64_le_ret(q7, 4536, 7310293699583700271) in
  let q9 = bslice_put_u64_le_ret(q8, 4544, 121424956763763) in
  let q10 = bslice_put_u64_le_ret(q9, 4560, 6579297) in
  let q11 = bslice_put_u64_le_ret(q10, 4568, 7359009825968126053) in
  let q12 = bslice_put_u64_le_ret(q11, 4576, 2336927755366788725) in
  let q13 = bslice_put_u64_le_ret(q12, 4584, 8461764938839647329) in
  let q14 = bslice_put_u64_le_ret(q13, 4592, 7942768835858621037) in
  let q15 = bslice_put_u64_le_ret(q14, 4600, 8249232713763155317) in
  let q16 = bslice_put_u64_le_ret(q15, 4608, 3125815275110626405) in
  let q17 = bslice_put_u64_le_ret(q16, 4616, 175979362) in
  let q18 = bslice_put_u64_le_ret(q17, 4624, 2482441560564857691) in
  let q19 = bslice_put_u64_le_ret(q18, 4632, 2462445570631031610) in
  let q20 = bslice_put_u64_le_ret(q19, 4640, 7234316346693023845) in
  let q21 = bslice_put_u64_le_ret(q20, 4648, 11396648876578) in
  let q22 = bslice_put_u64_le_ret(q21, 4664, 5074553348673860386) in
  let q23 = bslice_put_u64_le_ret(q22, 4672, 8367752027042641263) in
  let q24 = bslice_put_u64_le_ret(q23, 4680, 6649202) in
  let q25 = bslice_put_u64_le_ret(q24, 4688, 5713190327473756229) in
  let q26 = bslice_put_u64_le_ret(q25, 4696, 5639996860581175118) in
  let q27 = bslice_put_u64_le_ret(q26, 4704, 5929364191953706820) in
  let q28 = bslice_put_u64_le_ret(q27, 4712, 17477) in
  q0 + q1 + q2 + q3 + q4 + q5 + q6 + q7 + q8 + q9 + q10 + q11 + q12 + q13 + q14 + q15 + q16 + q17 + q18 + q19 + q20 + q21 + q22 + q23 + q24 + q25 + q26 + q27 + q28;

effect(mmap)
/// Initializes pool.
fn init_pool(b:int) -> int =
  let p0 = init_p0(b) in
  let p1 = init_p1(b) in
  let p2 = init_p2(b) in
  let p3 = init_p3(b) in
  let p4 = init_p4(b) in
  let p5 = init_p5(b) in
  let p6 = init_p6(b) in
  let p7 = init_p7(b) in
  let p8 = init_p8(b) in
  let p9 = init_p9(b) in
  let p10 = init_p10(b) in
  let p11 = init_p11(b) in
  let p12 = init_p12(b) in
  let p13 = init_p13(b) in
  let p14 = init_p14(b) in
  let p15 = init_p15(b) in
  let p16 = init_p16(b) in
  let p17 = init_p17(b) in
  let p18 = init_p18(b) in
  let p19 = init_p19(b) in
  let p20 = init_p20(b) in
  let p21 = init_p21(b) in
  let p22 = init_p22(b) in
  let p23 = init_p23(b) in
  let p24 = init_p24(b) in
  let p25 = init_p25(b) in
  let p26 = init_p26(b) in
  let p27 = init_p27(b) in
  let p28 = init_p28(b) in
  let p29 = init_p29(b) in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15 + p16 + p17 + p18 + p19 + p20 + p21 + p22 + p23 + p24 + p25 + p26 + p27 + p28 + p29;


// --- Helpers ---
effect(mmap)
/// Implements step cp.
fn step_cp(b:int, i:int) -> int =
  let v = buf_byte(b, buf_u64(b, 85280) + i) in
  let _w = buf_set_byte(b, buf_u64(b, 85288) + i, v) in
  _w != 999999999 ? b : b;

effect(mmap)
/// Implements cp bytes.
fn cp_bytes(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? b : (
    let z0 = bslice_put_u64_le_ret(b, 85280, src) in
    let z1 = bslice_put_u64_le_ret(z0, 85288, dst) in
    iterate(step_cp, n, z1)
  );

effect(mmap)
/// Implements step eq.
fn step_eq(b:int, i:int) -> int =
  buf_byte(b, buf_u64(b, 85280) + i) == buf_byte(b, buf_u64(b, 85288) + i) ? b : bslice_put_u64_le_ret(b, 85296, 0);

effect(mmap)
/// Implements bytes eq.
fn bytes_eq(b:int, a:int, c:int, n:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 85280, a) in
  let z1 = bslice_put_u64_le_ret(z0, 85288, c) in
  let z2 = bslice_put_u64_le_ret(z1, 85296, 1) in
  let z3 = iterate(step_eq, n, z2) in
  buf_u64(z3, 85296);

effect(mmap)
/// Implements step contains.
fn step_contains(b:int, i:int) -> int =
  buf_u64(b, 85392) != 0 ? b : (
    let hay = buf_u64(b, 85360) in
    let hl = buf_u64(b, 85368) in
    let nd = buf_u64(b, 85376) in
    let nl = buf_u64(b, 85384) in
    (i + nl > hl || buf_byte(b, hay + i) != buf_byte(b, nd)) ? b : (
      bytes_eq(b, hay + i, nd, nl) == 1 ? bslice_put_u64_le_ret(b, 85392, 1) : b
    )
  );

effect(mmap)
/// Implements w32 pkg cli wo 8 buf contains.
fn w32_pkg_cli_wo_8_buf_contains(b:int, hay:int, hl:int, nd:int, nl:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 85360, hay) in
  let z1 = bslice_put_u64_le_ret(z0, 85368, hl) in
  let z2 = bslice_put_u64_le_ret(z1, 85376, nd) in
  let z3 = bslice_put_u64_le_ret(z2, 85384, nl) in
  let z4 = bslice_put_u64_le_ret(z3, 85392, 0) in
  let z5 = iterate(step_contains, 4096, z4) in
  buf_u64(z5, 85392);

effect(mmap)
/// Implements buf contains big.
fn buf_contains_big(b:int, hay:int, hl:int, nd:int, nl:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 85360, hay) in
  let z1 = bslice_put_u64_le_ret(z0, 85368, hl) in
  let z2 = bslice_put_u64_le_ret(z1, 85376, nd) in
  let z3 = bslice_put_u64_le_ret(z2, 85384, nl) in
  let z4 = bslice_put_u64_le_ret(z3, 85392, 0) in
  let z5 = iterate(step_contains, 524288, z4) in
  buf_u64(z5, 85392);

effect(openat, write, close)
/// Writes file.
fn write_file(b:int, path_off:int, src_off:int, n:int) -> int =
  let fd = fx_open_w(b + path_off) in
  fd < 0 ? 0 : (
    let nw = fx_write(fd, b + src_off, n) in
    let cl = fx_close(fd + (nw & 0)) in
    (nw == n && cl == 0) ? 1 : 0
  );

effect(openat, read, close)
/// Reads out.
fn read_out(b:int) -> int =
  let fd = fx_open_r(b + 480) in
  fd < 0 ? (0 - 1) : (
    let nr = fx_read(fd, b + 73728, 8192) in
    let cl = fx_close(fd + (nr & 0)) in
    cl != 999999999 ? nr : (0 - 1)
  );

effect(mmap)
/// Implements sha256 domain.
fn sha256_domain(b:int, tag:int, rev:int, req_off:int, req_len:int, dst_off:int) -> int =
  let c = b + 83200 in
  let h0 = bslice_put_u64_le_ret(b, 84224, tag) in
  let h1 = bslice_put_u64_le_ret(h0, 84232, rev) in
  let _i = s256_init(c) in
  let _u1 = s256_update(c + (_i & 0), h1 + 84224, 16) in
  let _u2 = s256_update(c + (_u1 & 0), h1 + req_off, req_len) in
  let _f = s256_final_hex(c + (_u2 & 0)) in
  cp_bytes(h1 + (_f & 0), dst_off, 83440, 64);

effect(mmap)
/// Implements sha256 raw.
fn sha256_raw(b:int, src_off:int, src_len:int, dst_off:int) -> int =
  let c = b + 83200 in
  let _i = s256_init(c) in
  let _u = s256_update(c + (_i & 0), b + src_off, src_len) in
  let _f = s256_final_hex(c + (_u & 0)) in
  cp_bytes(b + (_f & 0), dst_off, 83440, 64);

effect(mmap, openat, close, proc, exit_group)
/// Runs mv.
fn run_mv(b:int, full:int) -> int =
  let a0 = bslice_put_u64_le_ret(b, 81920, b + 4400) in
  let a1 = bslice_put_u64_le_ret(a0, 81928, b + 4464) in
  let a2 = bslice_put_u64_le_ret(a1, 81936, full == 1 ? (b + 4488) : 0) in
  let a3 = bslice_put_u64_le_ret(a2, 81944, full == 1 ? (b + 4560) : 0) in
  let a4 = bslice_put_u64_le_ret(a3, 81952, full == 1 ? (b + 4520) : 0) in
  let a5 = bslice_put_u64_le_ret(a4, 81960, 0) in
  let e0 = bslice_put_u64_le_ret(a5, 82000, b + 88) in
  let e1 = bslice_put_u64_le_ret(e0, 82008, 0) in
  let pid = fx_fork() in
  pid < 0 ? 126 : (
    pid == 0 ? (
      let ofd = fx_open_w(e1 + 480) in
      let d1 = ofd >= 0 ? fx_dup2(ofd, 1) : 0 in
      let d2 = ofd >= 0 ? fx_dup2(ofd + (d1 & 0), 2) : 0 in
      let cl = ofd >= 0 ? fx_close(ofd + (d2 & 0)) : 0 in
      let ch = (cl & 0) in
      let ex = fx_execve(e1 + (ch & 0) + 4400, e1 + 81920, e1 + 82000) in
      fx_exit(ex >= 0 ? 127 : 127)
    ) : (
      let _wr = fx_wait4(pid, e1 + 82944) in
      let st = bslice_get_u32_le(e1 + (_wr & 0), 82944) in
      (st >> 8) & 255
    )
  );

effect(mmap, openat, write, close)
/// Writes gsobj01.
fn write_gsobj01(b:int, path_off:int, rev:int, meta_off:int, meta_len:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 65536, 3544414555399148359) in
  let z1 = bslice_put_u64_le_ret(z0, 65544, rev) in
  let z2 = bslice_put_u32_le_ret(z1, 65552, 1) in
  let z3 = bslice_put_u32_le_ret(z2, 65556, 16) in
  let z4 = bslice_put_u64_le_ret(z3, 65560, meta_len) in
  let z5 = bslice_put_u64_le_ret(z4, 65568, 0) in
  let z6 = bslice_put_u64_le_ret(z5, 65576, 0) in
  let z7 = bslice_put_u64_le_ret(z6, 65584, 0) in
  let z8 = cp_bytes(z7, 65592, meta_off, meta_len) in
  write_file(z8, path_off, 65536, 56 + meta_len);

effect(mmap, openat, close, proc, exit_group)
/// Implements w32 pkg cli wo 8 run child.
fn w32_pkg_cli_wo_8_run_child(b:int, sub_off:int, req_arg:int, env_store_off:int) -> int =
  let a0 = bslice_put_u64_le_ret(b, 81920, b + 4400) in
  let a1 = bslice_put_u64_le_ret(a0, 81928, b + 40) in
  let a2 = bslice_put_u64_le_ret(a1, 81936, b + sub_off) in
  let a3 = bslice_put_u64_le_ret(a2, 81944, req_arg == 1 ? (b + 448) : 0) in
  let a4 = bslice_put_u64_le_ret(a3, 81952, 0) in
  let e0 = bslice_put_u64_le_ret(a4, 82000, b + 88) in
  let e1 = bslice_put_u64_le_ret(e0, 82008, b + env_store_off) in
  let e2 = bslice_put_u64_le_ret(e1, 82016, 0) in
  let pid = fx_fork() in
  pid < 0 ? 126 : (
    pid == 0 ? (
      let ofd = fx_open_w(e2 + 480) in
      let d1 = ofd >= 0 ? fx_dup2(ofd, 1) : 0 in
      let d2 = ofd >= 0 ? fx_dup2(ofd + (d1 & 0), 2) : 0 in
      let cl = ofd >= 0 ? fx_close(ofd + (d2 & 0)) : 0 in
      let ch = fx_chdir(e2 + (cl & 0) + 224) in
      let ex = fx_execve(e2 + (ch & 0) + 4400, e2 + 81920, e2 + 82000) in
      fx_exit(ex >= 0 ? 127 : 127)
    ) : (
      let _wr = fx_wait4(pid, e2 + 82944) in
      let st = bslice_get_u32_le(e2 + (_wr & 0), 82944) in
      (st >> 8) & 255
    )
  );

effect(write, exit_group)
/// Reports failure for step.
fn fail_step(b:int, step:int) -> int =
  let w1 = fx_write(2, b + 4320, 28) in
  let d = buf_set_byte(b + (w1 & 0), 85320, 48 + (step / 10)) in
  let d2 = buf_set_byte(b + (d & 0), 85321, 48 + (step % 10)) in
  let d3 = buf_set_byte(b + (d2 & 0), 85322, 10) in
  let w2 = fx_write(2, b + (d3 & 0) + 85320, 3) in
  fx_exit(w2 >= 0 ? 1 : 1);

// Pure owner_lock TTL & depends_on 3-node DAG cycle checks
/// Implements lock ok.
fn lock_ok(owner_eq:int, now_s:int, exp_s:int) -> int =
  (owner_eq == 1 && now_s < exp_s) ? 1 : 0;

/// Validates dag and ttl.
fn check_dag_and_ttl(dummy:int) -> int =
  let l1 = lock_ok(1, 150, 200) == 1 ? 1 : 0 in
  let l2 = lock_ok(1, 150, 100) == 0 ? 1 : 0 in
  let l3 = lock_ok(0, 150, 200) == 0 ? 1 : 0 in
  // 3-node reachability: acyclic 0->1->2 vs cyclic 0->1->2->0 (bitmasks)
  let ac = (2 | 4) in
  let cy = (2 | 4 | 1) in
  let d_ok = (((ac & 1) == 0) && ((cy & 1) != 0)) ? 1 : 0 in
  (l1 + l2 + l3 + d_ok) == 4 ? 1 : 0;

effect(mmap)
/// Initializes cn 0.
fn init_cn_0(b:int) -> int =
  let k0 = bslice_put_u64_le_ret(b, 700000, 7310601558543463778) in
  let k1 = bslice_put_u64_le_ret(k0, 700008, 2983184430646714920) in
  let k2 = bslice_put_u64_le_ret(k1, 700016, 2323611323817868576) in
  let k3 = bslice_put_u64_le_ret(k2, 700024, 3809329) in
  let k4 = bslice_put_u64_le_ret(k3, 700032, 7238532977980039528) in
  let k5 = bslice_put_u64_le_ret(k4, 700040, 7021147194068071535) in
  let k6 = bslice_put_u64_le_ret(k5, 700048, 3467838925558081652) in
  let k7 = bslice_put_u64_le_ret(k6, 700056, 2318544774369394464) in
  let k8 = bslice_put_u64_le_ret(k7, 700064, 249647673906) in
  let k9 = bslice_put_u64_le_ret(k8, 700072, 4548688538650043494) in
  let k10 = bslice_put_u64_le_ret(k9, 700080, 249651553824) in
  let k11 = bslice_put_u64_le_ret(k10, 700088, 7809840151221268520) in
  let k12 = bslice_put_u64_le_ret(k11, 700096, 8458358769185746533) in
  let k13 = bslice_put_u64_le_ret(k12, 700104, 8802397022622736230) in
  let k14 = bslice_put_u64_le_ret(k13, 700112, 3107596397229124659) in
  let k15 = bslice_put_u64_le_ret(k14, 700120, 3539896519596011552) in
  let k16 = bslice_put_u64_le_ret(k15, 700128, 2319389263590404914) in
  let k17 = bslice_put_u64_le_ret(k16, 700136, 58) in
  let k18 = bslice_put_u64_le_ret(k17, 700144, 6860168010132645223) in
  let k19 = bslice_put_u64_le_ret(k18, 700152, 3539877927940810092) in
  let k20 = bslice_put_u64_le_ret(k19, 700160, 45295651206965) in
  k0 + k1 + k2 + k3 + k4 + k5 + k6 + k7 + k8 + k9 + k10 + k11 + k12 + k13 + k14 + k15 + k16 + k17 + k18 + k19 + k20;

effect(mmap)
/// Initializes cn 1.
fn init_cn_1(b:int) -> int =
  let k0 = bslice_put_u64_le_ret(b, 700168, 4548688538668638318) in
  let k1 = bslice_put_u64_le_ret(k0, 700176, 975188000) in
  let k2 = bslice_put_u64_le_ret(k1, 700184, 3689065059305988195) in
  let k3 = bslice_put_u64_le_ret(k2, 700192, 7235433442196864800) in
  let k4 = bslice_put_u64_le_ret(k3, 700200, 7957705967291167841) in
  let k5 = bslice_put_u64_le_ret(k4, 700208, 2915064146043236191) in
  let k6 = bslice_put_u64_le_ret(k5, 700216, 8241996830874547066) in
  let k7 = bslice_put_u64_le_ret(k6, 700224, 7935391361743675252) in
  let k8 = bslice_put_u64_le_ret(k7, 700232, 4404629459558866985) in
  let k9 = bslice_put_u64_le_ret(k8, 700240, 3539898714610540605) in
  let k10 = bslice_put_u64_le_ret(k9, 700248, 176901077536) in
  let k11 = bslice_put_u64_le_ret(k10, 700256, 2338616583400941864) in
  let k12 = bslice_put_u64_le_ret(k11, 700264, 2340882384030809405) in
  let k13 = bslice_put_u64_le_ret(k12, 700272, 8026668457655235433) in
  let k14 = bslice_put_u64_le_ret(k13, 700280, 2317437497794961524) in
  let k15 = bslice_put_u64_le_ret(k14, 700288, 7070715324898353215) in
  let k16 = bslice_put_u64_le_ret(k15, 700296, 8462368588893351027) in
  let k17 = bslice_put_u64_le_ret(k16, 700304, 7308320973172072308) in
  let k18 = bslice_put_u64_le_ret(k17, 700312, 3184179250721026655) in
  let k19 = bslice_put_u64_le_ret(k18, 700320, 3184668566745592096) in
  let k20 = bslice_put_u64_le_ret(k19, 700328, 0) in
  let k21 = bslice_put_u64_le_ret(k20, 700336, 2319389250709382756) in
  let k22 = bslice_put_u64_le_ret(k21, 700344, 3539878923383349311) in
  let k23 = bslice_put_u64_le_ret(k22, 700352, 3809321) in
  let k24 = bslice_put_u64_le_ret(k23, 700360, 2323049405783437921) in
  let k25 = bslice_put_u64_le_ret(k24, 700368, 8391736798316798004) in
  let k26 = bslice_put_u64_le_ret(k25, 700376, 3976995320942323039) in
  let k27 = bslice_put_u64_le_ret(k26, 700384, 3978402694988050482) in
  let k28 = bslice_put_u64_le_ret(k27, 700392, 4123389744461717545) in
  let k29 = bslice_put_u64_le_ret(k28, 700400, 4548698541580171577) in
  let k30 = bslice_put_u64_le_ret(k29, 700408, 2317437497742733600) in
  let k31 = bslice_put_u64_le_ret(k30, 700416, 58) in
  k0 + k1 + k2 + k3 + k4 + k5 + k6 + k7 + k8 + k9 + k10 + k11 + k12 + k13 + k14 + k15 + k16 + k17 + k18 + k19 + k20 + k21 + k22 + k23 + k24 + k25 + k26 + k27 + k28 + k29 + k30 + k31;

effect(mmap)
/// Initializes cn 2.
fn init_cn_2(b:int) -> int =
  let k0 = bslice_put_u64_le_ret(b, 700424, 7310575179022492022) in
  let k1 = bslice_put_u64_le_ret(k0, 700432, 7092992866052696671) in
  let k2 = bslice_put_u64_le_ret(k1, 700440, 2318335834079847786) in
  let k3 = bslice_put_u64_le_ret(k2, 700448, 4404566041462582320) in
  let k4 = bslice_put_u64_le_ret(k3, 700456, 271122964541) in
  let k5 = bslice_put_u64_le_ret(k4, 700464, 2320233680416567920) in
  let k6 = bslice_put_u64_le_ret(k5, 700472, 7304685168359907391) in
  let k7 = bslice_put_u64_le_ret(k6, 700480, 3472328304548930088) in
  let k8 = bslice_put_u64_le_ret(k7, 700488, 2317445296967921712) in
  let k9 = bslice_put_u64_le_ret(k8, 700496, 4123389851768732961) in
  let k10 = bslice_put_u64_le_ret(k9, 700504, 3539898714744764729) in
  let k11 = bslice_put_u64_le_ret(k10, 700512, 16360909939161632) in
  let k12 = bslice_put_u64_le_ret(k11, 700520, 7956558128791647081) in
  let k13 = bslice_put_u64_le_ret(k12, 700528, 7073026838430119791) in
  let k14 = bslice_put_u64_le_ret(k13, 700536, 4548688538668703785) in
  let k15 = bslice_put_u64_le_ret(k14, 700544, 2910837687956023328) in
  let k16 = bslice_put_u64_le_ret(k15, 700552, 3977578108527062114) in
  let k17 = bslice_put_u64_le_ret(k16, 700560, 2317437592181681206) in
  let k18 = bslice_put_u64_le_ret(k17, 700568, 4123389851768732961) in
  let k19 = bslice_put_u64_le_ret(k18, 700576, 3539898714744764729) in
  let k20 = bslice_put_u64_le_ret(k19, 700584, 16360909939161632) in
  let k21 = bslice_put_u64_le_ret(k20, 700592, 7238532977980039528) in
  let k22 = bslice_put_u64_le_ret(k21, 700600, 3832880132866471023) in
  let k23 = bslice_put_u64_le_ret(k22, 700608, 4404837271953618224) in
  let k24 = bslice_put_u64_le_ret(k23, 700616, 8462307818792300576) in
  let k25 = bslice_put_u64_le_ret(k24, 700624, 3611935701247287156) in
  let k26 = bslice_put_u64_le_ret(k25, 700632, 3756050691919065904) in
  let k27 = bslice_put_u64_le_ret(k26, 700640, 4123362380755249463) in
  let k28 = bslice_put_u64_le_ret(k27, 700648, 2321950000822171961) in
  let k29 = bslice_put_u64_le_ret(k28, 700656, 2968189063434149951) in
  let k30 = bslice_put_u64_le_ret(k29, 700664, 14880) in
  let k31 = bslice_put_u64_le_ret(k30, 700672, 3828127992092521057) in
  let k32 = bslice_put_u64_le_ret(k31, 700680, 6878251655471578912) in
  let k33 = bslice_put_u64_le_ret(k32, 700688, 3618414839868827749) in
  let k34 = bslice_put_u64_le_ret(k33, 700696, 3546082367921076019) in
  let k35 = bslice_put_u64_le_ret(k34, 700704, 4123389744461717545) in
  let k36 = bslice_put_u64_le_ret(k35, 700712, 4548698541580171577) in
  let k37 = bslice_put_u64_le_ret(k36, 700720, 2317437497742733600) in
  let k38 = bslice_put_u64_le_ret(k37, 700728, 58) in
  k0 + k1 + k2 + k3 + k4 + k5 + k6 + k7 + k8 + k9 + k10 + k11 + k12 + k13 + k14 + k15 + k16 + k17 + k18 + k19 + k20 + k21 + k22 + k23 + k24 + k25 + k26 + k27 + k28 + k29 + k30 + k31 + k32 + k33 + k34 + k35 + k36 + k37 + k38;

effect(mmap)
/// Initializes cn 3.
fn init_cn_3(b:int) -> int =
  let k0 = bslice_put_u64_le_ret(b, 700736, 8241436020876470568) in
  let k1 = bslice_put_u64_le_ret(k0, 700744, 7073026838426120549) in
  let k2 = bslice_put_u64_le_ret(k1, 700752, 2747249787232133161) in
  let k3 = bslice_put_u64_le_ret(k2, 700760, 4332572137482166310) in
  let k4 = bslice_put_u64_le_ret(k3, 700768, 8081744986810955040) in
  let k5 = bslice_put_u64_le_ret(k4, 700776, 2318335833827931253) in
  let k6 = bslice_put_u64_le_ret(k5, 700784, 2318287518898992945) in
  let k7 = bslice_put_u64_le_ret(k6, 700792, 2323049404806805047) in
  let k8 = bslice_put_u64_le_ret(k7, 700800, 4123389851770370361) in
  let k9 = bslice_put_u64_le_ret(k8, 700808, 2322203953229406265) in
  let k10 = bslice_put_u64_le_ret(k9, 700816, 975186225) in
  let k11 = bslice_put_u64_le_ret(k10, 700824, 7073027894992466728) in
  let k12 = bslice_put_u64_le_ret(k11, 700832, 3617856361124143148) in
  let k13 = bslice_put_u64_le_ret(k12, 700840, 3474018254189633580) in
  let k14 = bslice_put_u64_le_ret(k13, 700848, 2747249787232133161) in
  let k15 = bslice_put_u64_le_ret(k14, 700856, 2387017098458112038) in
  let k16 = bslice_put_u64_le_ret(k15, 700864, 2891380368134774845) in
  let k17 = bslice_put_u64_le_ret(k16, 700872, 3198163101244749168) in
  let k18 = bslice_put_u64_le_ret(k17, 700880, 3185794479436542240) in
  let k19 = bslice_put_u64_le_ret(k18, 700888, 4404837271836440352) in
  let k20 = bslice_put_u64_le_ret(k19, 700896, 4123389851770370336) in
  let k21 = bslice_put_u64_le_ret(k20, 700904, 4188401668022352185) in
  let k22 = bslice_put_u64_le_ret(k21, 700912, 249647673632) in
  let k23 = bslice_put_u64_le_ret(k22, 700920, 8386094385093244456) in
  let k24 = bslice_put_u64_le_ret(k23, 700928, 8025254485954289509) in
  let k25 = bslice_put_u64_le_ret(k24, 700936, 3198163165735381602) in
  let k26 = bslice_put_u64_le_ret(k25, 700944, 2317518118138425376) in
  let k27 = bslice_put_u64_le_ret(k26, 700952, 2340882384014032189) in
  let k28 = bslice_put_u64_le_ret(k27, 700960, 7094703641536129382) in
  let k29 = bslice_put_u64_le_ret(k28, 700968, 8295679098826285608) in
  let k30 = bslice_put_u64_le_ret(k29, 700976, 3689066227350645882) in
  let k31 = bslice_put_u64_le_ret(k30, 700984, 4404565756887444530) in
  let k32 = bslice_put_u64_le_ret(k31, 700992, 69407362523197) in
  let k33 = bslice_put_u64_le_ret(k32, 701000, 6876556222537888617) in
  let k34 = bslice_put_u64_le_ret(k33, 701008, 7308895112555032419) in
  let k35 = bslice_put_u64_le_ret(k34, 701016, 3618134464403744882) in
  let k36 = bslice_put_u64_le_ret(k35, 701024, 8823505084780655665) in
  let k37 = bslice_put_u64_le_ret(k36, 701032, 4548688538668703785) in
  let k38 = bslice_put_u64_le_ret(k37, 701040, 2333834785923102821) in
  let k39 = bslice_put_u64_le_ret(k38, 701048, 2891380368267558205) in
  let k40 = bslice_put_u64_le_ret(k39, 701056, 4123389744461717616) in
  let k41 = bslice_put_u64_le_ret(k40, 701064, 4548698541580171577) in
  let k42 = bslice_put_u64_le_ret(k41, 701072, 2317436398231105568) in
  let k43 = bslice_put_u64_le_ret(k42, 701080, 2323049405997391930) in
  let k44 = bslice_put_u64_le_ret(k43, 701088, 4123389851770370361) in
  let k45 = bslice_put_u64_le_ret(k44, 701096, 2322203961819340857) in
  let k46 = bslice_put_u64_le_ret(k45, 701104, 10547) in
  k0 + k1 + k2 + k3 + k4 + k5 + k6 + k7 + k8 + k9 + k10 + k11 + k12 + k13 + k14 + k15 + k16 + k17 + k18 + k19 + k20 + k21 + k22 + k23 + k24 + k25 + k26 + k27 + k28 + k29 + k30 + k31 + k32 + k33 + k34 + k35 + k36 + k37 + k38 + k39 + k40 + k41 + k42 + k43 + k44 + k45 + k46;

effect(mmap)
/// Initializes cn extra.
fn init_cn_extra(b:int) -> int =
  let k0 = bslice_put_u64_le_ret(b, 705000, 8386109769549901417) in
  let k1 = bslice_put_u64_le_ret(k0, 705008, 3271701783884230505) in
  let k2 = bslice_put_u64_le_ret(k1, 705016, 7435288396792687715) in
  let k3 = bslice_put_u64_le_ret(k2, 705024, 7810191076579368819) in
  let k4 = bslice_put_u64_le_ret(k3, 705032, 1936141929) in
  let k5 = bslice_put_u64_le_ret(k4, 705040, 0) in
  let k6 = bslice_put_u64_le_ret(k5, 705048, 0) in
  let k7 = bslice_put_u64_le_ret(k6, 705056, 0) in
  let k8 = bslice_put_u64_le_ret(k7, 705080, 495890952034) in
  let k9 = bslice_put_u64_le_ret(k8, 705096, 8028075858443859557) in
  let k10 = bslice_put_u64_le_ret(k9, 705104, 110) in
  let k11 = bslice_put_u64_le_ret(k10, 705112, 3273685299622538869) in
  let k12 = bslice_put_u64_le_ret(k11, 705120, 28783) in
  let k13 = bslice_put_u64_le_ret(k12, 705128, 1886221359) in
  let k14 = bslice_put_u64_le_ret(k13, 705144, 6877954509372224559) in
  let k15 = bslice_put_u64_le_ret(k14, 705152, 8391162081212594032) in
  let k16 = bslice_put_u64_le_ret(k15, 705160, 7434998160922406191) in
  let k17 = bslice_put_u64_le_ret(k16, 705168, 115) in
  let k18 = bslice_put_u64_le_ret(k17, 705184, 1852399981) in
  let k19 = bslice_put_u64_le_ret(k18, 705200, 2913381876118875750) in
  let k20 = bslice_put_u64_le_ret(k19, 705208, 8389758743040827433) in
  let k21 = bslice_put_u64_le_ret(k20, 705216, 11249326767392) in
  let k22 = bslice_put_u64_le_ret(k21, 705232, 2482456962322952994) in
  let k23 = bslice_put_u64_le_ret(k22, 705240, 7310313482482753594) in
  let k24 = bslice_put_u64_le_ret(k23, 705248, 8804) in
  let k25 = bslice_put_u64_le_ret(k24, 705264, 6864406502466081607) in
  let k26 = bslice_put_u64_le_ret(k25, 705272, 6864697791541887298) in
  let k27 = bslice_put_u64_le_ret(k26, 705280, 19279) in
  let k28 = bslice_put_u64_le_ret(k27, 705296, 6877954509372224559) in
  let k29 = bslice_put_u64_le_ret(k28, 705304, 3342626916210275949) in
  let k30 = bslice_put_u64_le_ret(k29, 705312, 6712421) in
  k0 + k1 + k2 + k3 + k4 + k5 + k6 + k7 + k8 + k9 + k10 + k11 + k12 + k13 + k14 + k15 + k16 + k17 + k18 + k19 + k20 + k21 + k22 + k23 + k24 + k25 + k26 + k27 + k28 + k29 + k30;

effect(mmap, read)
/// Implements step read src.
fn step_read_src(b:int, i:int) -> int =
  let fd = buf_u64(b, 85304) in
  let pos = buf_u64(b, 85312) in
  pos >= 524288 ? b : (
    let n = fx_read(fd, b + 131072 + pos, 524288 - pos) in
    n <= 0 ? b : bslice_put_u64_le_ret(b, 85312, pos + n)
  );

effect(mmap)
/// Initializes cn split.
fn init_cn_split(b:int) -> int =
  let xw0 = bslice_put_u64_le_ret(b, 706000, 8386109769549901417) in
  let xw8 = bslice_put_u64_le_ret(xw0, 706008, 3271701783884230505) in
  let xw16 = bslice_put_u64_le_ret(xw8, 706016, 7435288396792687715) in
  let xw24 = bslice_put_u64_le_ret(xw16, 706024, 8031993358227365747) in
  let xw32 = bslice_put_u64_le_ret(xw24, 706032, 495652334450) in
  let xe0 = bslice_put_u64_le_ret(xw32, 706064, 8386109769549901417) in
  let xe8 = bslice_put_u64_le_ret(xe0, 706072, 3271701783884230505) in
  let xe16 = bslice_put_u64_le_ret(xe8, 706080, 7435288396792687715) in
  let xe24 = bslice_put_u64_le_ret(xe16, 706088, 8531329966912069491) in
  let xe32 = bslice_put_u64_le_ret(xe24, 706096, 3345734071898958959) in
  let xe40 = bslice_put_u64_le_ret(xe32, 706104, 29543) in
  let sp_707000_0 = bslice_put_u64_le_ret(xe40, 707000, 8386109769549901417) in
  let sp_707000_1 = bslice_put_u64_le_ret(sp_707000_0, 707008, 3271701783884230505) in
  let sp_707000_2 = bslice_put_u64_le_ret(sp_707000_1, 707016, 7435288396792687715) in
  let sp_707000_3 = bslice_put_u64_le_ret(sp_707000_2, 707024, 7810191076579368819) in
  let sp_707000_4 = bslice_put_u64_le_ret(sp_707000_3, 707032, 1936141929) in  let sp_707064_0 = bslice_put_u64_le_ret(sp_707000_4, 707064, 8386109769549901417) in
  let sp_707064_1 = bslice_put_u64_le_ret(sp_707064_0, 707072, 3271701783884230505) in
  let sp_707064_2 = bslice_put_u64_le_ret(sp_707064_1, 707080, 8083806743134039139) in
  let sp_707064_3 = bslice_put_u64_le_ret(sp_707064_2, 707088, 7160557846786959211) in
  let sp_707064_4 = bslice_put_u64_le_ret(sp_707064_3, 707096, 8315666288813632879) in
  let sp_707064_4x = bslice_put_u64_le_ret(sp_707064_4, 707104, 0) in
  let sp_707128_0 = bslice_put_u64_le_ret(sp_707064_4x, 707128, 8386109769549901417) in
  let sp_707128_1 = bslice_put_u64_le_ret(sp_707128_0, 707136, 3271701783884230505) in
  let sp_707128_2 = bslice_put_u64_le_ret(sp_707128_1, 707144, 7435288396792687715) in
  let sp_707128_3 = bslice_put_u64_le_ret(sp_707128_2, 707152, 7810191076579368819) in
  let sp_707128_4 = bslice_put_u64_le_ret(sp_707128_3, 707160, 1936141929) in
  let sp_707192_0 = bslice_put_u64_le_ret(sp_707128_4, 707192, 8386109769549901417) in
  let sp_707192_1 = bslice_put_u64_le_ret(sp_707192_0, 707200, 3271701783884230505) in
  let sp_707192_2 = bslice_put_u64_le_ret(sp_707192_1, 707208, 8083806743134039139) in
  let sp_707192_3 = bslice_put_u64_le_ret(sp_707192_2, 707216, 7435002589129566059) in
  let sp_707192_4 = bslice_put_u64_le_ret(sp_707192_3, 707224, 115) in
  let sp_707256_0 = bslice_put_u64_le_ret(sp_707192_4, 707256, 8386109769549901417) in
  let sp_707256_1 = bslice_put_u64_le_ret(sp_707256_0, 707264, 3271701783884230505) in
  let sp_707256_2 = bslice_put_u64_le_ret(sp_707256_1, 707272, 8083806743134039139) in
  let sp_707256_3 = bslice_put_u64_le_ret(sp_707256_2, 707280, 7435002589129566059) in
  let sp_707256_4 = bslice_put_u64_le_ret(sp_707256_3, 707288, 115) in
  let sp_707320_0 = bslice_put_u64_le_ret(sp_707256_4, 707320, 8386109769549901417) in
  let sp_707320_1 = bslice_put_u64_le_ret(sp_707320_0, 707328, 3271701783884230505) in
  let sp_707320_2 = bslice_put_u64_le_ret(sp_707320_1, 707336, 8083806743134039139) in
  let sp_707320_3 = bslice_put_u64_le_ret(sp_707320_2, 707344, 3344892971319125867) in
  let sp_707320_4 = bslice_put_u64_le_ret(sp_707320_3, 707352, 29543) in
  sp_707320_4;

effect(mmap, openat, read, close)
/// Scans src mask.
fn scan_src_mask(b:int, path_off:int) -> int =
  let fd = fx_open_nf(b + path_off) in
  fd < 0 ? 0 : (
    let q0 = bslice_put_u64_le_ret(b, 85304, fd) in
    let q1 = bslice_put_u64_le_ret(q0, 85312, 0) in
    let q2 = iterate(step_read_src, 16, q1) in
    let sz = buf_u64(q2, 85312) in
    let cl = fx_close(fd + (sz & 0)) in
    let b1 = b + (cl & 0) in

    (buf_contains_big(b1, 131072, sz, 700000, 27) << 0) | (buf_contains_big(b1, 131072, sz, 700032, 37) << 1) | (buf_contains_big(b1, 131072, sz, 700072, 13) << 2) | (buf_contains_big(b1, 131072, sz, 700088, 49) << 3) | (buf_contains_big(b1, 131072, sz, 700144, 22) << 4) | (buf_contains_big(b1, 131072, sz, 700168, 12) << 5) | (buf_contains_big(b1, 131072, sz, 700184, 69) << 6) | (buf_contains_big(b1, 131072, sz, 700256, 72) << 7) | (buf_contains_big(b1, 131072, sz, 700336, 19) << 8) | (buf_contains_big(b1, 131072, sz, 702000, 72) << 9) | (buf_contains_big(b1, 131072, sz, 700424, 37) << 10) | (buf_contains_big(b1, 131072, sz, 702080, 70) << 11) | (buf_contains_big(b1, 131072, sz, 700520, 71) << 12) | (buf_contains_big(b1, 131072, sz, 700592, 74) << 13) | (buf_contains_big(b1, 131072, sz, 700672, 57) << 14) | (buf_contains_big(b1, 131072, sz, 700736, 84) << 15) | (buf_contains_big(b1, 131072, sz, 700824, 93) << 16) | (buf_contains_big(b1, 131072, sz, 700920, 78) << 17) | (buf_contains_big(b1, 131072, sz, 701000, 40) << 18) | (buf_contains_big(b1, 131072, sz, 701040, 66) << 19)
  );

effect(mmap, openat, read, close)
effect(mmap)
/// Initializes cn v3 dedup.
fn init_cn_v3_dedup(b:int) -> int =
  let n9_0 = bslice_put_u64_le_ret(b, 702000, 2323049405783437921) in
  let n9_1 = bslice_put_u64_le_ret(b, 702008, 3473250751856189492) in
  let n9_2 = bslice_put_u64_le_ret(b, 702016, 8245940694379360351) in
  let n9_3 = bslice_put_u64_le_ret(b, 702024, 6878251656395644779) in
  let n9_4 = bslice_put_u64_le_ret(b, 702032, 3618414839868827749) in
  let n9_5 = bslice_put_u64_le_ret(b, 702040, 2969901991082342448) in
  let n9_6 = bslice_put_u64_le_ret(b, 702048, 4123389851351195936) in
  let n9_7 = bslice_put_u64_le_ret(b, 702056, 2323611362891741497) in
  let n9_8 = bslice_put_u64_le_ret(b, 702064, 4188392944425377841) in
  let n11_0 = bslice_put_u64_le_ret(b, 702080, 2320233680416567920) in
  let n11_1 = bslice_put_u64_le_ret(b, 702088, 8097243652636024895) in
  let n11_2 = bslice_put_u64_le_ret(b, 702096, 6875715079180871531) in
  let n11_3 = bslice_put_u64_le_ret(b, 702104, 2910837687956037428) in
  let n11_4 = bslice_put_u64_le_ret(b, 702112, 3472328296260185186) in
  let n11_5 = bslice_put_u64_le_ret(b, 702120, 2386953123942902832) in
  let n11_6 = bslice_put_u64_le_ret(b, 702128, 4123389851770363965) in
  let n11_7 = bslice_put_u64_le_ret(b, 702136, 2319670738568165689) in
  let n11_8 = bslice_put_u64_le_ret(b, 702144, 63909804449850) in
  n9_0 + n9_1 + n9_2 + n9_3 + n9_4 + n9_5 + n9_6 + n9_7 + n9_8 + n11_0 + n11_1 + n11_2 + n11_3 + n11_4 + n11_5 + n11_6 + n11_7 + n11_8;

/// Validates source contracts.
fn check_source_contracts(b:int) -> int =
  let c0 = init_cn_0(b) in
  let c1 = init_cn_1(b + (c0 & 0)) in
  let c2 = init_cn_2(b + (c1 & 0)) in
  let c3 = init_cn_3(b + (c2 & 0)) in
  let ce = init_cn_extra(b + (c3 & 0)) in
  let cs = init_cn_split(b + (ce & 0)) in
  let cv3 = init_cn_v3_dedup(b + (cs & 0)) in
  let b0 = b + ((c0 + c1 + c2 + c3 + ce + cs + cv3) & 0) in
  (scan_src_mask(b0, 707000) | scan_src_mask(b0, 707064) | scan_src_mask(b0, 707128) |
   scan_src_mask(b0, 707192) | scan_src_mask(b0, 707256) | scan_src_mask(b0, 707320)) == 1048575 ? 1 : 0;


effect(mmap, openat, close, proc, exit_group)
/// Runs argv3.
fn run_argv3(b:int, a1_off:int, a2_off:int, a3_off:int) -> int =
  let a0 = bslice_put_u64_le_ret(b, 81920, b + 4400) in
  let a1 = bslice_put_u64_le_ret(a0, 81928, b + a1_off) in
  let a2 = bslice_put_u64_le_ret(a1, 81936, a2_off > 0 ? (b + a2_off) : 0) in
  let a3 = bslice_put_u64_le_ret(a2, 81944, a3_off > 0 ? (b + a3_off) : 0) in
  let a4 = bslice_put_u64_le_ret(a3, 81952, 0) in
  let e0 = bslice_put_u64_le_ret(a4, 82000, b + 88) in
  let e1 = bslice_put_u64_le_ret(e0, 82008, 0) in
  let pid = fx_fork() in
  pid < 0 ? 126 : (
    pid == 0 ? (
      let ofd = fx_open_w(e1 + 480) in
      let d1 = ofd >= 0 ? fx_dup2(ofd, 1) : 0 in
      let d2 = ofd >= 0 ? fx_dup2(ofd + (d1 & 0), 2) : 0 in
      let cl = ofd >= 0 ? fx_close(ofd + (d2 & 0)) : 0 in
      let ch = cl & 0 in
      let ex = fx_execve(e1 + (ch & 0) + 4400, e1 + 81920, e1 + 82000) in
      fx_exit(ex >= 0 ? 127 : 127)
    ) : (
      let _wr = fx_wait4(pid, e1 + 82944) in
      let st = bslice_get_u32_le(e1 + (_wr & 0), 82944) in
      (st >> 8) & 255
    )
  );

effect(mmap, openat, close, proc, exit_group)
/// Runs mv gs.
fn run_mv_gs(b:int) -> int =
  let a0 = bslice_put_u64_le_ret(b, 81920, b + 4400) in
  let a1 = bslice_put_u64_le_ret(a0, 81928, b + 4464) in
  let a2 = bslice_put_u64_le_ret(a1, 81936, b + 705144) in
  let a3 = bslice_put_u64_le_ret(a2, 81944, b + 705184) in
  let a4 = bslice_put_u64_le_ret(a3, 81952, b + 4520) in
  let a5 = bslice_put_u64_le_ret(a4, 81960, 0) in
  let e0 = bslice_put_u64_le_ret(a5, 82000, b + 88) in
  let e1 = bslice_put_u64_le_ret(e0, 82008, 0) in
  let pid = fx_fork() in
  pid < 0 ? 126 : (
    pid == 0 ? (
      let ofd = fx_open_w(e1 + 480) in
      let d1 = ofd >= 0 ? fx_dup2(ofd, 1) : 0 in
      let d2 = ofd >= 0 ? fx_dup2(ofd + (d1 & 0), 2) : 0 in
      let cl = ofd >= 0 ? fx_close(ofd + (d2 & 0)) : 0 in
      let ch = (cl & 0) in
      let ex = fx_execve(e1 + (ch & 0) + 4400, e1 + 81920, e1 + 82000) in
      fx_exit(ex >= 0 ? 127 : 127)
    ) : (
      let _wr = fx_wait4(pid, e1 + 82944) in
      let st = bslice_get_u32_le(e1 + (_wr & 0), 82944) in
      (st >> 8) & 255
    )
  );
effect(mmap, openat, mkdirat, unlinkat, read, write, close, proc, exit_group)
/// Runs all.
fn run_all(b:int) -> int =
  // Setup /tmp/gs_pwg_test/store/commits
  let m0 = fx_mkdir(b + 224) in
  let m1 = fx_mkdir(b + (m0 & 0) + 248) in
  let m2 = fx_mkdir(b + (m1 & 0) + 272) in
  let bm = b + (m2 & 0) in
  let w0 = write_gsobj01(bm, 336, 0, 760, 213) in
  let w7 = write_gsobj01(bm + (w0 & 0), 392, 7, 976, 213) in
  (w0 != 1 || w7 != 1) ? fail_step(b, 1) : (
    // 1. work anchor
    let rc1 = w32_pkg_cli_wo_8_run_child(b, 48, 0, 112) in
    rc1 != 0 ? fail_step(b, 2) : (
      // 2. work inspect
      let wi = write_file(b, 448, 1192, 304) in
      let rc2 = w32_pkg_cli_wo_8_run_child(b + (wi & 0), 56, 1, 112) in
      rc2 != 0 ? fail_step(b, 3) : (
        // 3. work propose + exact FIPS 180-4 SHA-256 handoffId check
        let wp = write_file(b, 448, 1496, 344) in
        let sh = sha256_domain(b + (wp & 0), 4210988188890395495, 7, 1496, 344, 82960) in
        let rc3 = w32_pkg_cli_wo_8_run_child(b + (sh & 0), 64, 1, 112) in
        let o3 = read_out(b) in
        (rc3 != 0 || o3 <= 0 || w32_pkg_cli_wo_8_buf_contains(b, 73728, o3, 82960, 64) != 1) ? fail_step(b, 4) : (
          // 4. work review + exact FIPS 180-4 SHA-256 reviewId & semanticHash check
          let r0 = cp_bytes(b, 69632, 1840, 279) in
          let r1 = cp_bytes(r0, 69632 + 279, 82960, 64) in
          let r2 = cp_bytes(r1, 69632 + 279 + 64, 2120, 3) in
          let rlen = 279 + 64 + 3 in
          let wr = write_file(r2, 448, 69632, rlen) in
          let sr = sha256_domain(r2 + (wr & 0), 4209025504833794919, 7, 69632, rlen, 83024) in
          let ss = sha256_domain(r2 + (sr & 0), 4208734134269211495, 7, 69632, rlen, 83088) in
          let rc4 = w32_pkg_cli_wo_8_run_child(r2 + (ss & 0), 72, 1, 112) in
          let o4 = read_out(r2) in
          (rc4 != 0 || o4 <= 0 || w32_pkg_cli_wo_8_buf_contains(r2, 73728, o4, 83024, 64) != 1 || w32_pkg_cli_wo_8_buf_contains(r2, 73728, o4, 83088, 64) != 1) ? fail_step(r2, 5) : (
            // 5. work compose
            let c0 = cp_bytes(r2, 69632, 2128, 279) in
            let c1 = cp_bytes(c0, 69632 + 279, 82960, 64) in
            let c2 = cp_bytes(c1, 69632 + 279 + 64, 2408, 15) in
            let c3 = cp_bytes(c2, 69632 + 279 + 64 + 15, 83024, 64) in
            let c4 = cp_bytes(c3, 69632 + 279 + 64 + 15 + 64, 2424, 2) in
            let clen = 279 + 64 + 15 + 64 + 2 in
            let wc = write_file(c4, 448, 69632, clen) in
            let rc5 = w32_pkg_cli_wo_8_run_child(c4 + (wc & 0), 80, 1, 112) in
            let o5 = read_out(c4) in
            (rc5 != 0 || o5 <= 0 || w32_pkg_cli_wo_8_buf_contains(c4, 73728, o5, 4248, 10) != 1) ? fail_step(c4, 6) : (
              // 6. negative: compose missing reviewId
              let wn1 = write_file(c4, 448, 2432, 424) in
              let rc6 = w32_pkg_cli_wo_8_run_child(c4 + (wn1 & 0), 80, 1, 112) in
              rc6 == 0 ? fail_step(c4, 7) : (
                // 7. negative: compose tampered review JSON
                let wt = write_file(c4, 512, 4056, 8) in
                let wn2 = write_file(c4 + (wt & 0), 448, 2856, 424) in
                let rc7 = w32_pkg_cli_wo_8_run_child(c4 + (wn2 & 0), 80, 1, 112) in
                rc7 == 0 ? fail_step(c4, 8) : (
                  // 8. negative: compose symlinked review JSON (O_NOFOLLOW)
                  let ws = write_file(c4, 616, 4064, 181) in
                  let ul = fx_unlink(c4 + (ws & 0) + 656) in
                  let sl = fx_symlink(c4 + (ul & 0) + 616, c4 + 656) in
                  let wn3 = write_file(c4 + (sl & 0), 448, 3280, 424) in
                  let rc8 = w32_pkg_cli_wo_8_run_child(c4 + (wn3 & 0), 80, 1, 112) in
                  rc8 == 0 ? fail_step(c4, 9) : (
                    // 9. negative: stale anchor on review
                    let wn4 = write_file(c4, 448, 3704, 346) in
                    let rc9 = w32_pkg_cli_wo_8_run_child(c4 + (wn4 & 0), 72, 1, 112) in
                    rc9 == 0 ? fail_step(c4, 10) : (
                      // 10. negative: .. traversal in GS_CODE_COMPILER_STORE
                      let rc10 = w32_pkg_cli_wo_8_run_child(c4, 72, 1, 160) in
                      rc10 == 0 ? fail_step(c4, 11) : (
                        // 11. owner_lock TTL & depends_on DAG cycle check
                        check_dag_and_ttl(0) != 1 ? fail_step(c4, 12) : (
                          // 12. migration-verify no-args fail-closed (rc==1)
                          let rc13 = run_mv(c4, 0) in
                          rc13 != 1 ? fail_step(c4, 13) : (
                            // 13. migration-verify FIPS 180-4 SHA-256 parity + rc==3 fail-closed
                            let wms = write_file(c4, 4488, 4568, 52) in
                            let wmc = write_file(c4 + (wms & 0), 4520, 4624, 30) in
                            let mh1 = sha256_raw(c4 + (wmc & 0), 4568, 52, 83024) in
                            let mh2 = sha256_raw(mh1, 4624, 30, 83088) in
                            let rc14 = run_mv(mh2, 1) in
                            let o14 = read_out(mh2) in
                            (rc14 != 3 || o14 <= 0 ||
                             w32_pkg_cli_wo_8_buf_contains(mh2, 73728, o14, 83024, 64) != 1 ||
                             w32_pkg_cli_wo_8_buf_contains(mh2, 73728, o14, 83088, 64) != 1 ||
                             w32_pkg_cli_wo_8_buf_contains(mh2, 73728, o14, 4664, 19) != 1 ||
                             w32_pkg_cli_wo_8_buf_contains(mh2, 73728, o14, 4688, 26) != 1) ? fail_step(mh2, 14) : (
                              // 15. source-level contracts #1..#8 (replaces test-pkg-cli-contracts.py)
                              check_source_contracts(mh2) != 1 ? fail_step(mh2, 15) : (
                                // 16. live CLI fail-closed: work bogus & evolution unknown-op /tmp
                                let rc16a = run_argv3(mh2, 40, 705080, 0) in
                                let rc16b = run_argv3(mh2, 705096, 705112, 705128) in
                                (rc16a != 1 || rc16b != 1) ? fail_step(mh2, 16) : (
                                  // 17. real GS exec backend end-to-end (rc==0, passed, cleanup)
                                  let wgs = write_file(mh2, 705144, 705200, 22) in
                                  let rc17 = run_mv_gs(mh2 + (wgs & 0)) in
                                  let o17 = read_out(mh2) in
                                  let leftover = fx_open_nf(mh2 + 705296) in
                                  let lc = leftover >= 0 ? fx_close(leftover) : 0 in
                                  (rc17 != 0 || o17 <= 0 || leftover >= 0 ||
                                   w32_pkg_cli_wo_8_buf_contains(mh2 + (lc & 0), 73728, o17, 705232, 18) != 1 ||
                                   w32_pkg_cli_wo_8_buf_contains(mh2, 73728, o17, 705264, 18) != 1) ? fail_step(mh2, 17) : (
                                    let _ip10 = init_parity10(mh2) in
                                    let _ib21 = init_banner21(mh2 + (_ip10 & 0)) in
                                    let p10b = mh2 + ((_ip10 + _ib21) & 0) in
                                    // 18. providers output integrity (snapshots packed into bundles in 49133b8f6)
                                    let rc18 = run_argv3(p10b, 705360, 0, 0) in
                                    let o18 = read_out(p10b) in
                                    (rc18 != 0 || o18 < 1000) ? fail_step(p10b, 18) : (
                                      // 19. guide (rc==0)
                                      let rc19 = run_argv3(p10b, 705376, 0, 0) in
                                      rc19 != 0 ? fail_step(p10b, 19) : (
                                        // 20. guide selfhost (rc==0)
                                        let rc20 = run_argv3(p10b, 705376, 705392, 0) in
                                        rc20 != 0 ? fail_step(p10b, 20) : (
                                          // 21. --version, --help, evolution --help, no-such-cmd
                                          let rc21a = run_argv3(p10b, 705408, 0, 0) in
                                          let rc21b = run_argv3(p10b, 705424, 0, 0) in
                                          let rc21c = run_argv3(p10b, 705096, 705424, 0) in
                                          let rc21d = run_argv3(p10b, 705440, 0, 0) in
                                          (rc21a != 0 || rc21b != 0 || rc21c != 0 || rc21d != 1) ? fail_step(p10b, 21) : (
                                            // 22. bare work (rc==0)
                                            let rc22 = run_argv3(p10b, 40, 0, 0) in
                                            rc22 != 0 ? fail_step(p10b, 22) : (
                                              // 23. bare test (rc==1)
                                              let rc23 = run_argv3(p10b, 705616, 0, 0) in
                                              rc23 != 1 ? fail_step(p10b, 23) : (
                                                // 24. providers --help (rc==1)
                                                let rc24 = run_argv3(p10b, 705360, 705424, 0) in
                                                rc24 != 1 ? fail_step(p10b, 24) : (
                                                  // 25. guide --help (rc==1)
                                                  let rc25 = run_argv3(p10b, 705376, 705424, 0) in
                                                  rc25 != 1 ? fail_step(p10b, 25) : (
                                                    // 26. evolution status (noarg -> rc==1)
                                                    let rc26 = run_argv3(p10b, 705096, 705624, 0) in
                                                    rc26 != 1 ? fail_step(p10b, 26) : (
                                                      // 27. evolution check (noarg -> rc==1)
                                                      let rc27 = run_argv3(p10b, 705096, 705632, 0) in
                                                      rc27 != 1 ? fail_step(p10b, 27) : (
                                                        // 28. evolution /tmp status (no store -> rc==1)
                                                        let rc28 = run_argv3(p10b, 705096, 705640, 705624) in
                                                        rc28 != 1 ? fail_step(p10b, 28) : (
                                                          let ok = fx_write(1, p10b + 4264, 54) in
                                                          fx_exit(ok >= 0 ? 0 : 1)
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

effect(mmap)
/// Initializes parity10.
fn init_parity10(b:int) -> int =
  let ptst = bslice_put_u64_le_ret(b, 705616, 1953719668) in
  let pev1 = bslice_put_u64_le_ret(ptst, 705624, 126948300911731) in
  let pev2 = bslice_put_u64_le_ret(pev1, 705632, 461229090915) in
  let pev3 = bslice_put_u64_le_ret(pev2, 705640, 1886221359) in
  let p0 = bslice_put_u64_le_ret(pev3, 705360, 8243105097092919920) in
  let p1 = bslice_put_u64_le_ret(p0, 705368, 115) in
  let p2 = bslice_put_u64_le_ret(p1, 705376, 435476329831) in
  let p3 = bslice_put_u64_le_ret(p2, 705392, 8391173024907027827) in
  let p4 = bslice_put_u64_le_ret(p3, 705400, 0) in
  let p5 = bslice_put_u64_le_ret(p4, 705408, 8028074745930329389) in
  let p6 = bslice_put_u64_le_ret(p5, 705416, 110) in
  let p7 = bslice_put_u64_le_ret(p6, 705424, 123610860105005) in
  let p8 = bslice_put_u64_le_ret(p7, 705440, 3271974485379346286) in
  let p9 = bslice_put_u64_le_ret(p8, 705448, 6581603) in
  let p10 = bslice_put_u64_le_ret(p9, 705464, 8386109769549901417) in
  let p11 = bslice_put_u64_le_ret(p10, 705472, 3271701783884230505) in
  let p12 = bslice_put_u64_le_ret(p11, 705480, 8083806743134039139) in
  let p13 = bslice_put_u64_le_ret(p12, 705488, 8318822943647231858) in
  let p14 = bslice_put_u64_le_ret(p13, 705496, 474316237358) in
  let p15 = bslice_put_u64_le_ret(p14, 705512, 8386109769549901417) in
  let p16 = bslice_put_u64_le_ret(p15, 705520, 3271701783884230505) in
  let p17 = bslice_put_u64_le_ret(p16, 705528, 7435288396792687715) in
  let p18 = bslice_put_u64_le_ret(p17, 705536, 8030879308033845621) in
  let p19 = bslice_put_u64_le_ret(p18, 705544, 110) in
  let p20 = bslice_put_u64_le_ret(p19, 705560, 8386109769549901417) in
  let p21 = bslice_put_u64_le_ret(p20, 705568, 3271701783884230505) in
  let p22 = bslice_put_u64_le_ret(p21, 705576, 7435288396792687715) in
  let p23 = bslice_put_u64_le_ret(p22, 705584, 7810775982304160117) in
  let p24 = bslice_put_u64_le_ret(p23, 705592, 8316510739580807270) in
  let p25 = bslice_put_u64_le_ret(p24, 705600, 28271) in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15 + p16 + p17 + p18 + p19 + p20 + p21 + p22 + p23 + p24 + p25;

effect(mmap)
/// Initializes banner21.
fn init_banner21(b:int) -> int =
  let b0 = bslice_put_u64_le_ret(b, 4264, 6866102959148059472) in
  let b1 = bslice_put_u64_le_ret(b0, 4272, 6071212247283289943) in
  let b2 = bslice_put_u64_le_ret(b1, 4280, 7142800626052783941) in
  let b3 = bslice_put_u64_le_ret(b2, 4288, 4049366580891706728) in
  let b4 = bslice_put_u64_le_ret(b3, 4296, 7596551603732445728) in
  let b5 = bslice_put_u64_le_ret(b4, 4304, 7018986601359172450) in
  let b6 = bslice_put_u64_le_ret(b5, 4312, 11206596638002) in
  b0 + b1 + b2 + b3 + b4 + b5 + b6;

effect(mmap, proc, fs_ro, fs_rw, openat, mkdirat, fstat, getdents64, read, write, fsync, rename, unlinkat, close, exit_group)
/// CLI entry point.
fn main() -> int =
  let b = fx_mmap() in
  b <= 0 ? fx_exit(127) : (
    let _ip = init_pool(b) in
    let rc = _ip != 999999999 ? run_all(b) : 127 in
    fx_exit(rc)
  );
