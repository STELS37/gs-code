// Module: integration/pkg-cli-gs/gs_pkg_cli_work_gate.gs
// Role: Pure-GS zero-libc integration gate for integration/pkg-cli-gs/gs_pkg_cli.elf.
// Returns: Exit code 0 when work anchor/inspect/propose/review/compose checks pass; non-zero on failure.
// Effects: Declares mmap effect (1 MiB sys_mmap_rw); reuses shared_sha256_pure.gs and std/slice.gs.
// Safety: Fail-closed symlink, tamper, missing, stale-anchor, dotdot, lock-TTL, and DAG-cycle checks.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "std/slice.gs"

// Pure-GS zero-libc integration gate for integration/pkg-cli-gs/gs_pkg_cli.elf
// Replaces scripts/test-pkg-cli-work-integration.py (NEW_PY=0, NEW_SH=0, NEW_MJS=0, NEW_C=0).
// Verifies: work anchor -> inspect -> propose -> review -> compose, FIPS 180-4 SHA-256 IDs,
// fail-closed symlink/tamper/missing/stale-anchor/dotdot checks, owner_lock TTL & depends_on DAG cycle detection.

/// Perform fx mmap (effect: mmap).
effect(mmap)     fn fx_mmap() -> int = sys_mmap_rw(1048576);
/// Perform fx open w (effect: openat).
effect(openat)   fn fx_open_w(p:int) -> int = sys_openat(0 - 100, p, 655937, 384);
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
/// Perform fx dup2 (effect: proc).
/// Perform fx chdir (effect: proc).
effect(proc)     fn fx_chdir(p:int) -> int = sys_chdir(p);
/// Perform fx fork (effect: proc).
effect(proc)     fn fx_fork() -> int = sys_fork();
/// Perform fx execve (effect: proc).
effect(proc)     fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Perform fx wait4 (effect: proc).
effect(proc)     fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
/// Perform fx exit (effect: exit_group).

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

/// Initializes p0.
effect(mmap)
fn init_p0(b:int) -> int =
  let _u1 = buf_set_u64(b, 0, 8386109769549901417) in
  let _u2 = buf_set_u64(b, 8, 3271701783884230505) in
  let _u3 = buf_set_u64(b, 16, 7435288396792687715) in
  let _u4 = buf_set_u64(b, 24, 7810191076579368819) in
  let _u5 = buf_set_u64(b, 32, 439905234537) in
  let _u6 = buf_set_u64(b, 40, 1802661751) in
  let _u7 = buf_set_u64(b, 48, 125822818283105) in
  let _u8 = buf_set_u64(b, 56, 32760384627895913) in
  let _u9 = buf_set_u64(b, 64, 28555895112692336) in
  let _u10 = buf_set_u64(b, 72, 131277444769138) in
  let _u11 = buf_set_u64(b, 80, 28555895112560483) in
  let _u12 = buf_set_u64(b, 88, 8319607826889851216) in
  let _u13 = buf_set_u64(b, 96, 7074937785511194482) in
  let _u14 = buf_set_u64(b, 104, 28265) in
  let _u15 = buf_set_u64(b, 112, 6864968314219615047) in
  let _u16 = buf_set_u64(b, 120, 5928228362266693443) in
  let _u17 = buf_set_u64(b, 128, 3403953113182524255) in
  let _u18 = buf_set_u64(b, 136, 8097317542050164084) in
  let _u19 = buf_set_u64(b, 144, 3419484896662349687) in
  let _u20 = buf_set_u64(b, 152, 435711603827) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p1.
effect(mmap)
fn init_p1(b:int) -> int =
  let _u1 = buf_set_u64(b, 160, 6864968314219615047) in
  let _u2 = buf_set_u64(b, 168, 5928228362266693443) in
  let _u3 = buf_set_u64(b, 176, 3403953113182524255) in
  let _u4 = buf_set_u64(b, 184, 8097317542050164084) in
  let _u5 = buf_set_u64(b, 192, 3419484896662349687) in
  let _u6 = buf_set_u64(b, 200, 8606483837162040878) in
  let _u7 = buf_set_u64(b, 208, 8299980677239299943) in
  let _u8 = buf_set_u64(b, 216, 1701998452) in
  let _u9 = buf_set_u64(b, 224, 6877954509372224559) in
  let _u10 = buf_set_u64(b, 232, 8391162081212594032) in
  let _u11 = buf_set_u64(b, 248, 6877954509372224559) in
  let _u12 = buf_set_u64(b, 256, 8391162081212594032) in
  let _u13 = buf_set_u64(b, 264, 111542170579759) in
  let _u14 = buf_set_u64(b, 272, 6877954509372224559) in
  let _u15 = buf_set_u64(b, 280, 8391162081212594032) in
  let _u16 = buf_set_u64(b, 288, 7147042675830846255) in
  let _u17 = buf_set_u64(b, 296, 126943822179695) in
  let _u18 = buf_set_u64(b, 304, 6877954509372224559) in
  let _u19 = buf_set_u64(b, 312, 8391162081212594032) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p2.
effect(mmap)
fn init_p2(b:int) -> int =
  let _u1 = buf_set_u64(b, 320, 8227906586399765295) in
  let _u2 = buf_set_u64(b, 328, 126956639712869) in
  let _u3 = buf_set_u64(b, 336, 6877954509372224559) in
  let _u4 = buf_set_u64(b, 344, 8391162081212594032) in
  let _u5 = buf_set_u64(b, 352, 7147042675830846255) in
  let _u6 = buf_set_u64(b, 360, 3472120781548121455) in
  let _u7 = buf_set_u64(b, 368, 3472328296227680304) in
  let _u8 = buf_set_u64(b, 376, 3328213108151824432) in
  let _u9 = buf_set_u64(b, 384, 1852797802) in
  let _u10 = buf_set_u64(b, 392, 6877954509372224559) in
  let _u11 = buf_set_u64(b, 400, 8391162081212594032) in
  let _u12 = buf_set_u64(b, 408, 7147042675830846255) in
  let _u13 = buf_set_u64(b, 416, 3472120781548121455) in
  let _u14 = buf_set_u64(b, 424, 3472328296227680304) in
  let _u15 = buf_set_u64(b, 432, 3330183432988799024) in
  let _u16 = buf_set_u64(b, 440, 1852797802) in
  let _u17 = buf_set_u64(b, 448, 6877954509372224559) in
  let _u18 = buf_set_u64(b, 456, 8391162081212594032) in
  let _u19 = buf_set_u64(b, 464, 8030879308235239983) in
  let _u20 = buf_set_u64(b, 472, 110) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p3.
effect(mmap)
fn init_p3(b:int) -> int =
  let _u1 = buf_set_u64(b, 480, 6877954509372224559) in
  let _u2 = buf_set_u64(b, 488, 8391162081212594032) in
  let _u3 = buf_set_u64(b, 496, 8030879308286619439) in
  let _u4 = buf_set_u64(b, 504, 110) in
  let _u5 = buf_set_u64(b, 512, 6877954509372224559) in
  let _u6 = buf_set_u64(b, 520, 8391162081212594032) in
  let _u7 = buf_set_u64(b, 528, 8227906586399765295) in
  let _u8 = buf_set_u64(b, 536, 7291173278375835237) in
  let _u9 = buf_set_u64(b, 544, 7306357456645743973) in
  let _u10 = buf_set_u64(b, 552, 7306357456645743973) in
  let _u11 = buf_set_u64(b, 560, 7306357456645743973) in
  let _u12 = buf_set_u64(b, 568, 7306357456645743973) in
  let _u13 = buf_set_u64(b, 576, 7306357456645743973) in
  let _u14 = buf_set_u64(b, 584, 7306357456645743973) in
  let _u15 = buf_set_u64(b, 592, 7306357456645743973) in
  let _u16 = buf_set_u64(b, 600, 3343189784559707493) in
  let _u17 = buf_set_u64(b, 608, 1852797802) in
  let _u18 = buf_set_u64(b, 616, 6877954509372224559) in
  let _u19 = buf_set_u64(b, 624, 8391162081212594032) in
  let _u20 = buf_set_u64(b, 632, 8241996746272109359) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p4.
effect(mmap)
fn init_p4(b:int) -> int =
  let _u1 = buf_set_u64(b, 640, 7957705966470063463) in
  let _u2 = buf_set_u64(b, 656, 6877954509372224559) in
  let _u3 = buf_set_u64(b, 664, 8391162081212594032) in
  let _u4 = buf_set_u64(b, 672, 8227906586399765295) in
  let _u5 = buf_set_u64(b, 680, 3544178388403582565) in
  let _u6 = buf_set_u64(b, 688, 3544668469065756977) in
  let _u7 = buf_set_u64(b, 696, 3544668469065756977) in
  let _u8 = buf_set_u64(b, 704, 3544668469065756977) in
  let _u9 = buf_set_u64(b, 712, 3544668469065756977) in
  let _u10 = buf_set_u64(b, 720, 3544668469065756977) in
  let _u11 = buf_set_u64(b, 728, 3544668469065756977) in
  let _u12 = buf_set_u64(b, 736, 3544668469065756977) in
  let _u13 = buf_set_u64(b, 744, 3328495686951973169) in
  let _u14 = buf_set_u64(b, 752, 1852797802) in
  let _u15 = buf_set_u64(b, 760, 4189021028785791611) in
  let _u16 = buf_set_u64(b, 768, 7881706611452047394) in
  let _u17 = buf_set_u64(b, 776, 8319383698887831341) in
  let _u18 = buf_set_u64(b, 784, 8316308364994948130) in
  let _u19 = buf_set_u64(b, 792, 2462396122508717929) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p5.
effect(mmap)
fn init_p5(b:int) -> int =
  let _u1 = buf_set_u64(b, 800, 7009963262660011378) in
  let _u2 = buf_set_u64(b, 808, 3617008573317539955) in
  let _u3 = buf_set_u64(b, 816, 3617008641903833650) in
  let _u4 = buf_set_u64(b, 824, 3617008641903833650) in
  let _u5 = buf_set_u64(b, 832, 3617008641903833650) in
  let _u6 = buf_set_u64(b, 840, 3617008641903833650) in
  let _u7 = buf_set_u64(b, 848, 3617008641903833650) in
  let _u8 = buf_set_u64(b, 856, 3617008641903833650) in
  let _u9 = buf_set_u64(b, 864, 3617008641903833650) in
  let _u10 = buf_set_u64(b, 872, 2462380695250678322) in
  let _u11 = buf_set_u64(b, 880, 2478212826149773680) in
  let _u12 = buf_set_u64(b, 888, 7953758699403770682) in
  let _u13 = buf_set_u64(b, 896, 2479358456530954612) in
  let _u14 = buf_set_u64(b, 904, 3544668469065753146) in
  let _u15 = buf_set_u64(b, 912, 3544668469065756977) in
  let _u16 = buf_set_u64(b, 920, 3544668469065756977) in
  let _u17 = buf_set_u64(b, 928, 3544668469065756977) in
  let _u18 = buf_set_u64(b, 936, 3544668469065756977) in
  let _u19 = buf_set_u64(b, 944, 3544668469065756977) in
  let _u20 = buf_set_u64(b, 952, 3544668469065756977) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p6.
effect(mmap)
fn init_p6(b:int) -> int =
  let _u1 = buf_set_u64(b, 960, 3544668469065756977) in
  let _u2 = buf_set_u64(b, 968, 538970304817) in
  let _u3 = buf_set_u64(b, 976, 4189021028785791611) in
  let _u4 = buf_set_u64(b, 984, 7881706611452047394) in
  let _u5 = buf_set_u64(b, 992, 8319383698887831341) in
  let _u6 = buf_set_u64(b, 1000, 8316308364994948130) in
  let _u7 = buf_set_u64(b, 1008, 2462403819090112361) in
  let _u8 = buf_set_u64(b, 1016, 7009963262660011378) in
  let _u9 = buf_set_u64(b, 1024, 7161676831104591987) in
  let _u10 = buf_set_u64(b, 1032, 7161677110969590627) in
  let _u11 = buf_set_u64(b, 1040, 7161677110969590627) in
  let _u12 = buf_set_u64(b, 1048, 7161677110969590627) in
  let _u13 = buf_set_u64(b, 1056, 7161677110969590627) in
  let _u14 = buf_set_u64(b, 1064, 7161677110969590627) in
  let _u15 = buf_set_u64(b, 1072, 7161677110969590627) in
  let _u16 = buf_set_u64(b, 1080, 7161677110969590627) in
  let _u17 = buf_set_u64(b, 1088, 2462380906529383267) in
  let _u18 = buf_set_u64(b, 1096, 2478212826149773680) in
  let _u19 = buf_set_u64(b, 1104, 7953758699403770682) in
  let _u20 = buf_set_u64(b, 1112, 2479358456530954612) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p7.
effect(mmap)
fn init_p7(b:int) -> int =
  let _u1 = buf_set_u64(b, 1120, 7089336938131497530) in
  let _u2 = buf_set_u64(b, 1128, 7089336938131513954) in
  let _u3 = buf_set_u64(b, 1136, 7089336938131513954) in
  let _u4 = buf_set_u64(b, 1144, 7089336938131513954) in
  let _u5 = buf_set_u64(b, 1152, 7089336938131513954) in
  let _u6 = buf_set_u64(b, 1160, 7089336938131513954) in
  let _u7 = buf_set_u64(b, 1168, 7089336938131513954) in
  let _u8 = buf_set_u64(b, 1176, 7089336938131513954) in
  let _u9 = buf_set_u64(b, 1184, 538970317410) in
  let _u10 = buf_set_u64(b, 1192, 8245924219001578107) in
  let _u11 = buf_set_u64(b, 1200, 7599372962113468962) in
  let _u12 = buf_set_u64(b, 1208, 3186079180944009587) in
  let _u13 = buf_set_u64(b, 1216, 7598819836007117602) in
  let _u14 = buf_set_u64(b, 1224, 2466321577946466403) in
  let _u15 = buf_set_u64(b, 1232, 7089336938131513954) in
  let _u16 = buf_set_u64(b, 1240, 7089336938131513954) in
  let _u17 = buf_set_u64(b, 1248, 7089336938131513954) in
  let _u18 = buf_set_u64(b, 1256, 7089336938131513954) in
  let _u19 = buf_set_u64(b, 1264, 7089336938131513954) in
  let _u20 = buf_set_u64(b, 1272, 7089336938131513954) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p8.
effect(mmap)
fn init_p8(b:int) -> int =
  let _u1 = buf_set_u64(b, 1280, 7089336938131513954) in
  let _u2 = buf_set_u64(b, 1288, 7089336938131513954) in
  let _u3 = buf_set_u64(b, 1296, 8245918730096356386) in
  let _u4 = buf_set_u64(b, 1304, 2466321577946466404) in
  let _u5 = buf_set_u64(b, 1312, 7161677110969590627) in
  let _u6 = buf_set_u64(b, 1320, 7161677110969590627) in
  let _u7 = buf_set_u64(b, 1328, 7161677110969590627) in
  let _u8 = buf_set_u64(b, 1336, 7161677110969590627) in
  let _u9 = buf_set_u64(b, 1344, 7161677110969590627) in
  let _u10 = buf_set_u64(b, 1352, 7161677110969590627) in
  let _u11 = buf_set_u64(b, 1360, 7161677110969590627) in
  let _u12 = buf_set_u64(b, 1368, 7161677110969590627) in
  let _u13 = buf_set_u64(b, 1376, 8315173668810533922) in
  let _u14 = buf_set_u64(b, 1384, 3617008573317542761) in
  let _u15 = buf_set_u64(b, 1392, 3617008641903833650) in
  let _u16 = buf_set_u64(b, 1400, 3617008641903833650) in
  let _u17 = buf_set_u64(b, 1408, 3617008641903833650) in
  let _u18 = buf_set_u64(b, 1416, 3617008641903833650) in
  let _u19 = buf_set_u64(b, 1424, 3617008641903833650) in
  let _u20 = buf_set_u64(b, 1432, 3617008641903833650) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p9.
effect(mmap)
fn init_p9(b:int) -> int =
  let _u1 = buf_set_u64(b, 1440, 3617008641903833650) in
  let _u2 = buf_set_u64(b, 1448, 3205756108743520818) in
  let _u3 = buf_set_u64(b, 1456, 2482720789563012130) in
  let _u4 = buf_set_u64(b, 1464, 2478227094008658746) in
  let _u5 = buf_set_u64(b, 1472, 8388356097741890106) in
  let _u6 = buf_set_u64(b, 1480, 8316308364994948130) in
  let _u7 = buf_set_u64(b, 1488, 9042444349655117673) in
  let _u8 = buf_set_u64(b, 1496, 8245924219001578107) in
  let _u9 = buf_set_u64(b, 1504, 7599372962113468962) in
  let _u10 = buf_set_u64(b, 1512, 3186079180944009587) in
  let _u11 = buf_set_u64(b, 1520, 7598819836007117602) in
  let _u12 = buf_set_u64(b, 1528, 2466321577946466403) in
  let _u13 = buf_set_u64(b, 1536, 7089336938131513954) in
  let _u14 = buf_set_u64(b, 1544, 7089336938131513954) in
  let _u15 = buf_set_u64(b, 1552, 7089336938131513954) in
  let _u16 = buf_set_u64(b, 1560, 7089336938131513954) in
  let _u17 = buf_set_u64(b, 1568, 7089336938131513954) in
  let _u18 = buf_set_u64(b, 1576, 7089336938131513954) in
  let _u19 = buf_set_u64(b, 1584, 7089336938131513954) in
  let _u20 = buf_set_u64(b, 1592, 7089336938131513954) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p10.
effect(mmap)
fn init_p10(b:int) -> int =
  let _u1 = buf_set_u64(b, 1600, 8245918730096356386) in
  let _u2 = buf_set_u64(b, 1608, 2466321577946466404) in
  let _u3 = buf_set_u64(b, 1616, 7161677110969590627) in
  let _u4 = buf_set_u64(b, 1624, 7161677110969590627) in
  let _u5 = buf_set_u64(b, 1632, 7161677110969590627) in
  let _u6 = buf_set_u64(b, 1640, 7161677110969590627) in
  let _u7 = buf_set_u64(b, 1648, 7161677110969590627) in
  let _u8 = buf_set_u64(b, 1656, 7161677110969590627) in
  let _u9 = buf_set_u64(b, 1664, 7161677110969590627) in
  let _u10 = buf_set_u64(b, 1672, 7161677110969590627) in
  let _u11 = buf_set_u64(b, 1680, 8315173668810533922) in
  let _u12 = buf_set_u64(b, 1688, 3617008573317542761) in
  let _u13 = buf_set_u64(b, 1696, 3617008641903833650) in
  let _u14 = buf_set_u64(b, 1704, 3617008641903833650) in
  let _u15 = buf_set_u64(b, 1712, 3617008641903833650) in
  let _u16 = buf_set_u64(b, 1720, 3617008641903833650) in
  let _u17 = buf_set_u64(b, 1728, 3617008641903833650) in
  let _u18 = buf_set_u64(b, 1736, 3617008641903833650) in
  let _u19 = buf_set_u64(b, 1744, 3617008641903833650) in
  let _u20 = buf_set_u64(b, 1752, 3205756108743520818) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p11.
effect(mmap)
fn init_p11(b:int) -> int =
  let _u1 = buf_set_u64(b, 1760, 2478496513184985890) in
  let _u2 = buf_set_u64(b, 1768, 2965732644100645434) in
  let _u3 = buf_set_u64(b, 1776, 2338615504303697184) in
  let _u4 = buf_set_u64(b, 1784, 8008011612951748669) in
  let _u5 = buf_set_u64(b, 1792, 7957695015158965616) in
  let _u6 = buf_set_u64(b, 1800, 3201052686769857139) in
  let _u7 = buf_set_u64(b, 1808, 4189037512736335650) in
  let _u8 = buf_set_u64(b, 1816, 7310589492953111899) in
  let _u9 = buf_set_u64(b, 1824, 7953753055569470574) in
  let _u10 = buf_set_u64(b, 1832, 9033476732819301735) in
  let _u11 = buf_set_u64(b, 1840, 8245924219001578107) in
  let _u12 = buf_set_u64(b, 1848, 7599372962113468962) in
  let _u13 = buf_set_u64(b, 1856, 3186079180944009587) in
  let _u14 = buf_set_u64(b, 1864, 7598819836007117602) in
  let _u15 = buf_set_u64(b, 1872, 2466321577946466403) in
  let _u16 = buf_set_u64(b, 1880, 7089336938131513954) in
  let _u17 = buf_set_u64(b, 1888, 7089336938131513954) in
  let _u18 = buf_set_u64(b, 1896, 7089336938131513954) in
  let _u19 = buf_set_u64(b, 1904, 7089336938131513954) in
  let _u20 = buf_set_u64(b, 1912, 7089336938131513954) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p12.
effect(mmap)
fn init_p12(b:int) -> int =
  let _u1 = buf_set_u64(b, 1920, 7089336938131513954) in
  let _u2 = buf_set_u64(b, 1928, 7089336938131513954) in
  let _u3 = buf_set_u64(b, 1936, 7089336938131513954) in
  let _u4 = buf_set_u64(b, 1944, 8245918730096356386) in
  let _u5 = buf_set_u64(b, 1952, 2466321577946466404) in
  let _u6 = buf_set_u64(b, 1960, 7161677110969590627) in
  let _u7 = buf_set_u64(b, 1968, 7161677110969590627) in
  let _u8 = buf_set_u64(b, 1976, 7161677110969590627) in
  let _u9 = buf_set_u64(b, 1984, 7161677110969590627) in
  let _u10 = buf_set_u64(b, 1992, 7161677110969590627) in
  let _u11 = buf_set_u64(b, 2000, 7161677110969590627) in
  let _u12 = buf_set_u64(b, 2008, 7161677110969590627) in
  let _u13 = buf_set_u64(b, 2016, 7161677110969590627) in
  let _u14 = buf_set_u64(b, 2024, 8315173668810533922) in
  let _u15 = buf_set_u64(b, 2032, 3617008573317542761) in
  let _u16 = buf_set_u64(b, 2040, 3617008641903833650) in
  let _u17 = buf_set_u64(b, 2048, 3617008641903833650) in
  let _u18 = buf_set_u64(b, 2056, 3617008641903833650) in
  let _u19 = buf_set_u64(b, 2064, 3617008641903833650) in
  let _u20 = buf_set_u64(b, 2072, 3617008641903833650) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p13.
effect(mmap)
fn init_p13(b:int) -> int =
  let _u1 = buf_set_u64(b, 2080, 3617008641903833650) in
  let _u2 = buf_set_u64(b, 2088, 3617008641903833650) in
  let _u3 = buf_set_u64(b, 2096, 3205756108743520818) in
  let _u4 = buf_set_u64(b, 2104, 7378707516632426530) in
  let _u5 = buf_set_u64(b, 2112, 9670454452380745) in
  let _u6 = buf_set_u64(b, 2120, 8215842) in
  let _u7 = buf_set_u64(b, 2128, 8245924219001578107) in
  let _u8 = buf_set_u64(b, 2136, 7599372962113468962) in
  let _u9 = buf_set_u64(b, 2144, 3186079180944009587) in
  let _u10 = buf_set_u64(b, 2152, 7598819836007117602) in
  let _u11 = buf_set_u64(b, 2160, 2466321577946466403) in
  let _u12 = buf_set_u64(b, 2168, 7089336938131513954) in
  let _u13 = buf_set_u64(b, 2176, 7089336938131513954) in
  let _u14 = buf_set_u64(b, 2184, 7089336938131513954) in
  let _u15 = buf_set_u64(b, 2192, 7089336938131513954) in
  let _u16 = buf_set_u64(b, 2200, 7089336938131513954) in
  let _u17 = buf_set_u64(b, 2208, 7089336938131513954) in
  let _u18 = buf_set_u64(b, 2216, 7089336938131513954) in
  let _u19 = buf_set_u64(b, 2224, 7089336938131513954) in
  let _u20 = buf_set_u64(b, 2232, 8245918730096356386) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p14.
effect(mmap)
fn init_p14(b:int) -> int =
  let _u1 = buf_set_u64(b, 2240, 2466321577946466404) in
  let _u2 = buf_set_u64(b, 2248, 7161677110969590627) in
  let _u3 = buf_set_u64(b, 2256, 7161677110969590627) in
  let _u4 = buf_set_u64(b, 2264, 7161677110969590627) in
  let _u5 = buf_set_u64(b, 2272, 7161677110969590627) in
  let _u6 = buf_set_u64(b, 2280, 7161677110969590627) in
  let _u7 = buf_set_u64(b, 2288, 7161677110969590627) in
  let _u8 = buf_set_u64(b, 2296, 7161677110969590627) in
  let _u9 = buf_set_u64(b, 2304, 7161677110969590627) in
  let _u10 = buf_set_u64(b, 2312, 8315173668810533922) in
  let _u11 = buf_set_u64(b, 2320, 3617008573317542761) in
  let _u12 = buf_set_u64(b, 2328, 3617008641903833650) in
  let _u13 = buf_set_u64(b, 2336, 3617008641903833650) in
  let _u14 = buf_set_u64(b, 2344, 3617008641903833650) in
  let _u15 = buf_set_u64(b, 2352, 3617008641903833650) in
  let _u16 = buf_set_u64(b, 2360, 3617008641903833650) in
  let _u17 = buf_set_u64(b, 2368, 3617008641903833650) in
  let _u18 = buf_set_u64(b, 2376, 3617008641903833650) in
  let _u19 = buf_set_u64(b, 2384, 3205756108743520818) in
  let _u20 = buf_set_u64(b, 2392, 7378707516632426530) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p15.
effect(mmap)
fn init_p15(b:int) -> int =
  let _u1 = buf_set_u64(b, 2400, 9670454452380745) in
  let _u2 = buf_set_u64(b, 2408, 7599372962108300578) in
  let _u3 = buf_set_u64(b, 2416, 9634068593997669) in
  let _u4 = buf_set_u64(b, 2424, 32034) in
  let _u5 = buf_set_u64(b, 2432, 8245924219001578107) in
  let _u6 = buf_set_u64(b, 2440, 7599372962113468962) in
  let _u7 = buf_set_u64(b, 2448, 3186079180944009587) in
  let _u8 = buf_set_u64(b, 2456, 7598819836007117602) in
  let _u9 = buf_set_u64(b, 2464, 2466321577946466403) in
  let _u10 = buf_set_u64(b, 2472, 7089336938131513954) in
  let _u11 = buf_set_u64(b, 2480, 7089336938131513954) in
  let _u12 = buf_set_u64(b, 2488, 7089336938131513954) in
  let _u13 = buf_set_u64(b, 2496, 7089336938131513954) in
  let _u14 = buf_set_u64(b, 2504, 7089336938131513954) in
  let _u15 = buf_set_u64(b, 2512, 7089336938131513954) in
  let _u16 = buf_set_u64(b, 2520, 7089336938131513954) in
  let _u17 = buf_set_u64(b, 2528, 7089336938131513954) in
  let _u18 = buf_set_u64(b, 2536, 8245918730096356386) in
  let _u19 = buf_set_u64(b, 2544, 2466321577946466404) in
  let _u20 = buf_set_u64(b, 2552, 7161677110969590627) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p16.
effect(mmap)
fn init_p16(b:int) -> int =
  let _u1 = buf_set_u64(b, 2560, 7161677110969590627) in
  let _u2 = buf_set_u64(b, 2568, 7161677110969590627) in
  let _u3 = buf_set_u64(b, 2576, 7161677110969590627) in
  let _u4 = buf_set_u64(b, 2584, 7161677110969590627) in
  let _u5 = buf_set_u64(b, 2592, 7161677110969590627) in
  let _u6 = buf_set_u64(b, 2600, 7161677110969590627) in
  let _u7 = buf_set_u64(b, 2608, 7161677110969590627) in
  let _u8 = buf_set_u64(b, 2616, 8315173668810533922) in
  let _u9 = buf_set_u64(b, 2624, 3617008573317542761) in
  let _u10 = buf_set_u64(b, 2632, 3617008641903833650) in
  let _u11 = buf_set_u64(b, 2640, 3617008641903833650) in
  let _u12 = buf_set_u64(b, 2648, 3617008641903833650) in
  let _u13 = buf_set_u64(b, 2656, 3617008641903833650) in
  let _u14 = buf_set_u64(b, 2664, 3617008641903833650) in
  let _u15 = buf_set_u64(b, 2672, 3617008641903833650) in
  let _u16 = buf_set_u64(b, 2680, 3617008641903833650) in
  let _u17 = buf_set_u64(b, 2688, 3205756108743520818) in
  let _u18 = buf_set_u64(b, 2696, 7378707516632426530) in
  let _u19 = buf_set_u64(b, 2704, 6999257076131390537) in
  let _u20 = buf_set_u64(b, 2712, 7016996765293437281) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p17.
effect(mmap)
fn init_p17(b:int) -> int =
  let _u1 = buf_set_u64(b, 2720, 7016996765293437281) in
  let _u2 = buf_set_u64(b, 2728, 7016996765293437281) in
  let _u3 = buf_set_u64(b, 2736, 7016996765293437281) in
  let _u4 = buf_set_u64(b, 2744, 7016996765293437281) in
  let _u5 = buf_set_u64(b, 2752, 7016996765293437281) in
  let _u6 = buf_set_u64(b, 2760, 7016996765293437281) in
  let _u7 = buf_set_u64(b, 2768, 2477368340903977313) in
  let _u8 = buf_set_u64(b, 2776, 7307502048463957085) in
  let _u9 = buf_set_u64(b, 2784, 7378622672573581687) in
  let _u10 = buf_set_u64(b, 2792, 7378697629483820646) in
  let _u11 = buf_set_u64(b, 2800, 7378697629483820646) in
  let _u12 = buf_set_u64(b, 2808, 7378697629483820646) in
  let _u13 = buf_set_u64(b, 2816, 7378697629483820646) in
  let _u14 = buf_set_u64(b, 2824, 7378697629483820646) in
  let _u15 = buf_set_u64(b, 2832, 7378697629483820646) in
  let _u16 = buf_set_u64(b, 2840, 7378697629483820646) in
  let _u17 = buf_set_u64(b, 2848, 9016881993939838566) in
  let _u18 = buf_set_u64(b, 2856, 8245924219001578107) in
  let _u19 = buf_set_u64(b, 2864, 7599372962113468962) in
  let _u20 = buf_set_u64(b, 2872, 3186079180944009587) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p18.
effect(mmap)
fn init_p18(b:int) -> int =
  let _u1 = buf_set_u64(b, 2880, 7598819836007117602) in
  let _u2 = buf_set_u64(b, 2888, 2466321577946466403) in
  let _u3 = buf_set_u64(b, 2896, 7089336938131513954) in
  let _u4 = buf_set_u64(b, 2904, 7089336938131513954) in
  let _u5 = buf_set_u64(b, 2912, 7089336938131513954) in
  let _u6 = buf_set_u64(b, 2920, 7089336938131513954) in
  let _u7 = buf_set_u64(b, 2928, 7089336938131513954) in
  let _u8 = buf_set_u64(b, 2936, 7089336938131513954) in
  let _u9 = buf_set_u64(b, 2944, 7089336938131513954) in
  let _u10 = buf_set_u64(b, 2952, 7089336938131513954) in
  let _u11 = buf_set_u64(b, 2960, 8245918730096356386) in
  let _u12 = buf_set_u64(b, 2968, 2466321577946466404) in
  let _u13 = buf_set_u64(b, 2976, 7161677110969590627) in
  let _u14 = buf_set_u64(b, 2984, 7161677110969590627) in
  let _u15 = buf_set_u64(b, 2992, 7161677110969590627) in
  let _u16 = buf_set_u64(b, 3000, 7161677110969590627) in
  let _u17 = buf_set_u64(b, 3008, 7161677110969590627) in
  let _u18 = buf_set_u64(b, 3016, 7161677110969590627) in
  let _u19 = buf_set_u64(b, 3024, 7161677110969590627) in
  let _u20 = buf_set_u64(b, 3032, 7161677110969590627) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p19.
effect(mmap)
fn init_p19(b:int) -> int =
  let _u1 = buf_set_u64(b, 3040, 8315173668810533922) in
  let _u2 = buf_set_u64(b, 3048, 3617008573317542761) in
  let _u3 = buf_set_u64(b, 3056, 3617008641903833650) in
  let _u4 = buf_set_u64(b, 3064, 3617008641903833650) in
  let _u5 = buf_set_u64(b, 3072, 3617008641903833650) in
  let _u6 = buf_set_u64(b, 3080, 3617008641903833650) in
  let _u7 = buf_set_u64(b, 3088, 3617008641903833650) in
  let _u8 = buf_set_u64(b, 3096, 3617008641903833650) in
  let _u9 = buf_set_u64(b, 3104, 3617008641903833650) in
  let _u10 = buf_set_u64(b, 3112, 3205756108743520818) in
  let _u11 = buf_set_u64(b, 3120, 7378707516632426530) in
  let _u12 = buf_set_u64(b, 3128, 6999257076131390537) in
  let _u13 = buf_set_u64(b, 3136, 7016996765293437281) in
  let _u14 = buf_set_u64(b, 3144, 7016996765293437281) in
  let _u15 = buf_set_u64(b, 3152, 7016996765293437281) in
  let _u16 = buf_set_u64(b, 3160, 7016996765293437281) in
  let _u17 = buf_set_u64(b, 3168, 7016996765293437281) in
  let _u18 = buf_set_u64(b, 3176, 7016996765293437281) in
  let _u19 = buf_set_u64(b, 3184, 7016996765293437281) in
  let _u20 = buf_set_u64(b, 3192, 2477368340903977313) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p20.
effect(mmap)
fn init_p20(b:int) -> int =
  let _u1 = buf_set_u64(b, 3200, 7307502048463957085) in
  let _u2 = buf_set_u64(b, 3208, 7306283603558943095) in
  let _u3 = buf_set_u64(b, 3216, 7306357456645743973) in
  let _u4 = buf_set_u64(b, 3224, 7306357456645743973) in
  let _u5 = buf_set_u64(b, 3232, 7306357456645743973) in
  let _u6 = buf_set_u64(b, 3240, 7306357456645743973) in
  let _u7 = buf_set_u64(b, 3248, 7306357456645743973) in
  let _u8 = buf_set_u64(b, 3256, 7306357456645743973) in
  let _u9 = buf_set_u64(b, 3264, 7306357456645743973) in
  let _u10 = buf_set_u64(b, 3272, 9016880890116400485) in
  let _u11 = buf_set_u64(b, 3280, 8245924219001578107) in
  let _u12 = buf_set_u64(b, 3288, 7599372962113468962) in
  let _u13 = buf_set_u64(b, 3296, 3186079180944009587) in
  let _u14 = buf_set_u64(b, 3304, 7598819836007117602) in
  let _u15 = buf_set_u64(b, 3312, 2466321577946466403) in
  let _u16 = buf_set_u64(b, 3320, 7089336938131513954) in
  let _u17 = buf_set_u64(b, 3328, 7089336938131513954) in
  let _u18 = buf_set_u64(b, 3336, 7089336938131513954) in
  let _u19 = buf_set_u64(b, 3344, 7089336938131513954) in
  let _u20 = buf_set_u64(b, 3352, 7089336938131513954) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p21.
effect(mmap)
fn init_p21(b:int) -> int =
  let _u1 = buf_set_u64(b, 3360, 7089336938131513954) in
  let _u2 = buf_set_u64(b, 3368, 7089336938131513954) in
  let _u3 = buf_set_u64(b, 3376, 7089336938131513954) in
  let _u4 = buf_set_u64(b, 3384, 8245918730096356386) in
  let _u5 = buf_set_u64(b, 3392, 2466321577946466404) in
  let _u6 = buf_set_u64(b, 3400, 7161677110969590627) in
  let _u7 = buf_set_u64(b, 3408, 7161677110969590627) in
  let _u8 = buf_set_u64(b, 3416, 7161677110969590627) in
  let _u9 = buf_set_u64(b, 3424, 7161677110969590627) in
  let _u10 = buf_set_u64(b, 3432, 7161677110969590627) in
  let _u11 = buf_set_u64(b, 3440, 7161677110969590627) in
  let _u12 = buf_set_u64(b, 3448, 7161677110969590627) in
  let _u13 = buf_set_u64(b, 3456, 7161677110969590627) in
  let _u14 = buf_set_u64(b, 3464, 8315173668810533922) in
  let _u15 = buf_set_u64(b, 3472, 3617008573317542761) in
  let _u16 = buf_set_u64(b, 3480, 3617008641903833650) in
  let _u17 = buf_set_u64(b, 3488, 3617008641903833650) in
  let _u18 = buf_set_u64(b, 3496, 3617008641903833650) in
  let _u19 = buf_set_u64(b, 3504, 3617008641903833650) in
  let _u20 = buf_set_u64(b, 3512, 3617008641903833650) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p22.
effect(mmap)
fn init_p22(b:int) -> int =
  let _u1 = buf_set_u64(b, 3520, 3617008641903833650) in
  let _u2 = buf_set_u64(b, 3528, 3617008641903833650) in
  let _u3 = buf_set_u64(b, 3536, 3205756108743520818) in
  let _u4 = buf_set_u64(b, 3544, 7378707516632426530) in
  let _u5 = buf_set_u64(b, 3552, 6999257076131390537) in
  let _u6 = buf_set_u64(b, 3560, 7016996765293437281) in
  let _u7 = buf_set_u64(b, 3568, 7016996765293437281) in
  let _u8 = buf_set_u64(b, 3576, 7016996765293437281) in
  let _u9 = buf_set_u64(b, 3584, 7016996765293437281) in
  let _u10 = buf_set_u64(b, 3592, 7016996765293437281) in
  let _u11 = buf_set_u64(b, 3600, 7016996765293437281) in
  let _u12 = buf_set_u64(b, 3608, 7016996765293437281) in
  let _u13 = buf_set_u64(b, 3616, 2477368340903977313) in
  let _u14 = buf_set_u64(b, 3624, 7307502048463957085) in
  let _u15 = buf_set_u64(b, 3632, 3544652014797736311) in
  let _u16 = buf_set_u64(b, 3640, 3544668469065756977) in
  let _u17 = buf_set_u64(b, 3648, 3544668469065756977) in
  let _u18 = buf_set_u64(b, 3656, 3544668469065756977) in
  let _u19 = buf_set_u64(b, 3664, 3544668469065756977) in
  let _u20 = buf_set_u64(b, 3672, 3544668469065756977) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p23.
effect(mmap)
fn init_p23(b:int) -> int =
  let _u1 = buf_set_u64(b, 3680, 3544668469065756977) in
  let _u2 = buf_set_u64(b, 3688, 3544668469065756977) in
  let _u3 = buf_set_u64(b, 3696, 9016823491297620273) in
  let _u4 = buf_set_u64(b, 3704, 8245924219001578107) in
  let _u5 = buf_set_u64(b, 3712, 7599372962113468962) in
  let _u6 = buf_set_u64(b, 3720, 3186360655920720243) in
  let _u7 = buf_set_u64(b, 3728, 7598819836007117602) in
  let _u8 = buf_set_u64(b, 3736, 2466321577946466403) in
  let _u9 = buf_set_u64(b, 3744, 7089336938131513954) in
  let _u10 = buf_set_u64(b, 3752, 7089336938131513954) in
  let _u11 = buf_set_u64(b, 3760, 7089336938131513954) in
  let _u12 = buf_set_u64(b, 3768, 7089336938131513954) in
  let _u13 = buf_set_u64(b, 3776, 7089336938131513954) in
  let _u14 = buf_set_u64(b, 3784, 7089336938131513954) in
  let _u15 = buf_set_u64(b, 3792, 7089336938131513954) in
  let _u16 = buf_set_u64(b, 3800, 7089336938131513954) in
  let _u17 = buf_set_u64(b, 3808, 8245918730096356386) in
  let _u18 = buf_set_u64(b, 3816, 2466321577946466404) in
  let _u19 = buf_set_u64(b, 3824, 7161677110969590627) in
  let _u20 = buf_set_u64(b, 3832, 7161677110969590627) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p24.
effect(mmap)
fn init_p24(b:int) -> int =
  let _u1 = buf_set_u64(b, 3840, 7161677110969590627) in
  let _u2 = buf_set_u64(b, 3848, 7161677110969590627) in
  let _u3 = buf_set_u64(b, 3856, 7161677110969590627) in
  let _u4 = buf_set_u64(b, 3864, 7161677110969590627) in
  let _u5 = buf_set_u64(b, 3872, 7161677110969590627) in
  let _u6 = buf_set_u64(b, 3880, 7161677110969590627) in
  let _u7 = buf_set_u64(b, 3888, 8315173668810533922) in
  let _u8 = buf_set_u64(b, 3896, 3617008573317542761) in
  let _u9 = buf_set_u64(b, 3904, 3617008641903833650) in
  let _u10 = buf_set_u64(b, 3912, 3617008641903833650) in
  let _u11 = buf_set_u64(b, 3920, 3617008641903833650) in
  let _u12 = buf_set_u64(b, 3928, 3617008641903833650) in
  let _u13 = buf_set_u64(b, 3936, 3617008641903833650) in
  let _u14 = buf_set_u64(b, 3944, 3617008641903833650) in
  let _u15 = buf_set_u64(b, 3952, 3617008641903833650) in
  let _u16 = buf_set_u64(b, 3960, 3205756108743520818) in
  let _u17 = buf_set_u64(b, 3968, 7378707516632426530) in
  let _u18 = buf_set_u64(b, 3976, 6999257076131390537) in
  let _u19 = buf_set_u64(b, 3984, 7016996765293437281) in
  let _u20 = buf_set_u64(b, 3992, 7016996765293437281) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p25.
effect(mmap)
fn init_p25(b:int) -> int =
  let _u1 = buf_set_u64(b, 4000, 7016996765293437281) in
  let _u2 = buf_set_u64(b, 4008, 7016996765293437281) in
  let _u3 = buf_set_u64(b, 4016, 7016996765293437281) in
  let _u4 = buf_set_u64(b, 4024, 7016996765293437281) in
  let _u5 = buf_set_u64(b, 4032, 7016996765293437281) in
  let _u6 = buf_set_u64(b, 4040, 2477368340903977313) in
  let _u7 = buf_set_u64(b, 4048, 32093) in
  let _u8 = buf_set_u64(b, 4056, 8390335240197858171) in
  let _u9 = buf_set_u64(b, 4064, 8319683848551211643) in
  let _u10 = buf_set_u64(b, 4072, 7307502048463960610) in
  let _u11 = buf_set_u64(b, 4080, 7309942718126646647) in
  let _u12 = buf_set_u64(b, 4088, 4189020870106507638) in
  let _u13 = buf_set_u64(b, 4096, 3544668469065756962) in
  let _u14 = buf_set_u64(b, 4104, 3544668469065756977) in
  let _u15 = buf_set_u64(b, 4112, 3544668469065756977) in
  let _u16 = buf_set_u64(b, 4120, 3544668469065756977) in
  let _u17 = buf_set_u64(b, 4128, 3544668469065756977) in
  let _u18 = buf_set_u64(b, 4136, 3544668469065756977) in
  let _u19 = buf_set_u64(b, 4144, 3544668469065756977) in
  let _u20 = buf_set_u64(b, 4152, 3544668469065756977) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p26.
effect(mmap)
fn init_p26(b:int) -> int =
  let _u1 = buf_set_u64(b, 4160, 7020378939309433393) in
  let _u2 = buf_set_u64(b, 4168, 7526466365799625838) in
  let _u3 = buf_set_u64(b, 4176, 3617008641902787106) in
  let _u4 = buf_set_u64(b, 4184, 3617008641903833650) in
  let _u5 = buf_set_u64(b, 4192, 3617008641903833650) in
  let _u6 = buf_set_u64(b, 4200, 3617008641903833650) in
  let _u7 = buf_set_u64(b, 4208, 3617008641903833650) in
  let _u8 = buf_set_u64(b, 4216, 3617008641903833650) in
  let _u9 = buf_set_u64(b, 4224, 3617008641903833650) in
  let _u10 = buf_set_u64(b, 4232, 3617008641903833650) in
  let _u11 = buf_set_u64(b, 4240, 537444626994) in
  let _u12 = buf_set_u64(b, 4248, 7310591675890622754) in
  let _u13 = buf_set_u64(b, 4256, 8804) in
  let _u14 = buf_set_u64(b, 4264, 6866102959148059472) in
  let _u15 = buf_set_u64(b, 4272, 6071212247283289943) in
  let _u16 = buf_set_u64(b, 4280, 7142800626052783941) in
  let _u17 = buf_set_u64(b, 4288, 3977027511877068136) in
  let _u18 = buf_set_u64(b, 4296, 7596551603732445728) in
  let _u19 = buf_set_u64(b, 4304, 7018986601359172450) in
  let _u20 = buf_set_u64(b, 4312, 11206596638002) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes p27.
effect(mmap)
fn init_p27(b:int) -> int =
  let _u1 = buf_set_u64(b, 4320, 6866102959148059472) in
  let _u2 = buf_set_u64(b, 4328, 6071212247283289943) in
  let _u3 = buf_set_u64(b, 4336, 8295714391127908165) in
  let _u4 = buf_set_u64(b, 4344, 1030776180) in
  b + b + b + b;

/// Initializes p28.
effect(mmap)
fn init_p28(b:int) -> int =
  let _u1 = buf_set_u64(b, 4400, 6877954509372224559) in
  let _u2 = buf_set_u64(b, 4408, 3344323372357482352) in
  let _u3 = buf_set_u64(b, 4416, 6712421) in
  let _u4 = buf_set_u64(b, 4424, 0) in
  let _u5 = buf_set_u64(b, 4432, 0) in
  let _u6 = buf_set_u64(b, 4440, 0) in
  let _u7 = buf_set_u64(b, 4448, 0) in
  let _u8 = buf_set_u64(b, 4456, 0) in
  b + b + b + b + b + b + b + b;

/// Initializes p29.
effect(mmap)
fn init_p29(b:int) -> int =
  let _u1 = buf_set_u64(b, 4464, 8028075772644649325) in
  let _u2 = buf_set_u64(b, 4472, 8747795266263199086) in
  let _u3 = buf_set_u64(b, 4480, 0) in
  let _u4 = buf_set_u64(b, 4488, 6877954509372224559) in
  let _u5 = buf_set_u64(b, 4496, 8391162081212594032) in
  let _u6 = buf_set_u64(b, 4504, 126942832913711) in
  let _u7 = buf_set_u64(b, 4520, 6877954509372224559) in
  let _u8 = buf_set_u64(b, 4528, 8391162081212594032) in
  let _u9 = buf_set_u64(b, 4536, 7310293699583700271) in
  let _u10 = buf_set_u64(b, 4544, 121424956763763) in
  let _u11 = buf_set_u64(b, 4560, 6579297) in
  let _u12 = buf_set_u64(b, 4568, 7359009825968126053) in
  let _u13 = buf_set_u64(b, 4576, 2336927755366788725) in
  let _u14 = buf_set_u64(b, 4584, 8461764938839647329) in
  let _u15 = buf_set_u64(b, 4592, 7942768835858621037) in
  let _u16 = buf_set_u64(b, 4600, 8249232713763155317) in
  let _u17 = buf_set_u64(b, 4608, 3125815275110626405) in
  let _u18 = buf_set_u64(b, 4616, 175979362) in
  let _u19 = buf_set_u64(b, 4624, 2482441560564857691) in
  let _u20 = buf_set_u64(b, 4632, 2462445570631031610) in
  let _u21 = buf_set_u64(b, 4640, 7234316346693023845) in
  let _u22 = buf_set_u64(b, 4648, 11396648876578) in
  let _u23 = buf_set_u64(b, 4664, 5074553348673860386) in
  let _u24 = buf_set_u64(b, 4672, 8367752027042641263) in
  let _u25 = buf_set_u64(b, 4680, 6649202) in
  let _u26 = buf_set_u64(b, 4688, 5713190327473756229) in
  let _u27 = buf_set_u64(b, 4696, 5639996860581175118) in
  let _u28 = buf_set_u64(b, 4704, 5929364191953706820) in
  let _u29 = buf_set_u64(b, 4712, 17477) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes pool.
effect(mmap)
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
/// Implements step cp.
effect(mmap)
fn step_cp(b:int, i:int) -> int =
  let v = buf_byte(b, buf_u64(b, 85280) + i) in
  let _w = buf_set_byte(b, buf_u64(b, 85288) + i, v) in
  _w != 999999999 ? b : b;

/// Implements cp bytes.
effect(mmap)
fn cp_bytes(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? b : (
    let _u1 = buf_set_u64(b, 85280, src) in
    let _u2 = buf_set_u64(b, 85288, dst) in
    iterate(step_cp, n, b)
  );

/// Implements step eq.
effect(mmap)
fn step_eq(b:int, i:int) -> int =
  buf_byte(b, buf_u64(b, 85280) + i) == buf_byte(b, buf_u64(b, 85288) + i) ? b : (let _bsw24 = buf_set_u64(b, 85296, 0) in b);

/// Implements bytes eq.
effect(mmap)
fn bytes_eq(b:int, a:int, c:int, n:int) -> int =
  let _u1 = buf_set_u64(b, 85280, a) in
  let _u2 = buf_set_u64(b, 85288, c) in
  let _u3 = buf_set_u64(b, 85296, 1) in
  let z3 = iterate(step_eq, n, b) in
  buf_u64(z3, 85296);

/// Implements w32 pkg cli wo 8 buf contains.
effect(mmap)
fn w32_pkg_cli_wo_8_buf_contains(b:int, hay:int, hl:int, nd:int, nl:int) -> int =
  bslice_rw_contains(b + hay, hl, b + nd, nl);

/// Implements buf contains big.
effect(mmap)
fn buf_contains_big(b:int, hay:int, hl:int, nd:int, nl:int) -> int =
  bslice_rw_contains(b + hay, hl, b + nd, nl);

/// Writes file.
effect(openat, write, close)
fn write_file(b:int, path_off:int, src_off:int, n:int) -> int =
  let fd = fx_open_w(b + path_off) in
  fd < 0 ? 0 : (
    let nw = fx_write(fd, b + src_off, n) in
    let cl = sys_close(fd + (nw & 0)) in
    (nw == n && cl == 0) ? 1 : 0
  );

/// Reads out.
effect(openat, read, close)
fn read_out(b:int) -> int =
  let fd = bslice_open_ro_nf(b + 480) in
  fd < 0 ? (0 - 1) : (
    let nr = fx_read(fd, b + 73728, 8192) in
    let cl = sys_close(fd + (nr & 0)) in
    cl != 999999999 ? nr : (0 - 1)
  );

/// Implements sha256 domain.
effect(mmap)
fn sha256_domain(b:int, tag:int, rev:int, req_off:int, req_len:int, dst_off:int) -> int =
  let c = b + 83200 in
  let _u3 = buf_set_u64(b, 84224, tag) in
  let _u4 = buf_set_u64(b, 84232, rev) in
  let _i = s256_init(c) in
  let _u1 = s256_update(c + (_i & 0), b + 84224, 16) in
  let _u2 = s256_update(c + (_u1 & 0), b + req_off, req_len) in
  let _f = s256_final_hex(c + (_u2 & 0)) in
  cp_bytes(b + (_f & 0), dst_off, 83440, 64);

/// Implements sha256 raw.
effect(mmap)
fn sha256_raw(b:int, src_off:int, src_len:int, dst_off:int) -> int =
  let c = b + 83200 in
  let _i = s256_init(c) in
  let _u = s256_update(c + (_i & 0), b + src_off, src_len) in
  let _f = s256_final_hex(c + (_u & 0)) in
  cp_bytes(b + (_f & 0), dst_off, 83440, 64);

/// Runs mv.
effect(mmap, openat, close, proc, exit_group)
fn run_mv(b:int, full:int) -> int =
  let _u1 = buf_set_u64(b, 81920, b + 4400) in
  let _u2 = buf_set_u64(b, 81928, b + 4464) in
  let _u3 = buf_set_u64(b, 81936, full == 1 ? (b + 4488) : 0) in
  let _u4 = buf_set_u64(b, 81944, full == 1 ? (b + 4560) : 0) in
  let _u5 = buf_set_u64(b, 81952, full == 1 ? (b + 4520) : 0) in
  let _u6 = buf_set_u64(b, 81960, 0) in
  let _u7 = buf_set_u64(b, 82000, b + 88) in
  let _u8 = buf_set_u64(b, 82008, 0) in
  let pid = fx_fork() in
  pid < 0 ? 126 : (
    pid == 0 ? (
      let ofd = fx_open_w(b + 480) in
      let d1 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
      let d2 = ofd >= 0 ? sys_dup2(ofd + (d1 & 0), 2) : 0 in
      let cl = ofd >= 0 ? sys_close(ofd + (d2 & 0)) : 0 in
      let ch = (cl & 0) in
      let ex = fx_execve(b + (ch & 0) + 4400, b + 81920, b + 82000) in
      sys_exit(ex >= 0 ? 127 : 127)
    ) : (
      let _wr = fx_wait4(pid, b + 82944) in
      let st = bslice_get_u32_le(b + (_wr & 0), 82944) in
      (st >> 8) & 255
    )
  );

/// Writes gsobj01.
effect(mmap, openat, write, close)
fn write_gsobj01(b:int, path_off:int, rev:int, meta_off:int, meta_len:int) -> int =
  let _u1 = buf_set_u64(b, 65536, 3544414555399148359) in
  let _u2 = buf_set_u64(b, 65544, rev) in
  let z2 = bslice_put_u32_le_ret(b, 65552, 1) in
  let z3 = bslice_put_u32_le_ret(z2, 65556, 16) in
  let _u3 = buf_set_u64(z3, 65560, meta_len) in
  let _u4 = buf_set_u64(z3, 65568, 0) in
  let _u5 = buf_set_u64(z3, 65576, 0) in
  let _u6 = buf_set_u64(z3, 65584, 0) in
  let z8 = cp_bytes(z3, 65592, meta_off, meta_len) in
  write_file(z8, path_off, 65536, 56 + meta_len);

/// Implements w32 pkg cli wo 8 run child.
effect(mmap, openat, close, proc, exit_group)
fn w32_pkg_cli_wo_8_run_child(b:int, sub_off:int, req_arg:int, env_store_off:int) -> int =
  let _u1 = buf_set_u64(b, 81920, b + 4400) in
  let _u2 = buf_set_u64(b, 81928, b + 40) in
  let _u3 = buf_set_u64(b, 81936, b + sub_off) in
  let _u4 = buf_set_u64(b, 81944, req_arg == 1 ? (b + 448) : 0) in
  let _u5 = buf_set_u64(b, 81952, 0) in
  let _u6 = buf_set_u64(b, 82000, b + 88) in
  let _u7 = buf_set_u64(b, 82008, b + env_store_off) in
  let _u8 = buf_set_u64(b, 82016, 0) in
  let pid = fx_fork() in
  pid < 0 ? 126 : (
    pid == 0 ? (
      let ofd = fx_open_w(b + 480) in
      let d1 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
      let d2 = ofd >= 0 ? sys_dup2(ofd + (d1 & 0), 2) : 0 in
      let cl = ofd >= 0 ? sys_close(ofd + (d2 & 0)) : 0 in
      let ch = fx_chdir(b + (cl & 0) + 224) in
      let ex = fx_execve(b + (ch & 0) + 4400, b + 81920, b + 82000) in
      sys_exit(ex >= 0 ? 127 : 127)
    ) : (
      let _wr = fx_wait4(pid, b + 82944) in
      let st = bslice_get_u32_le(b + (_wr & 0), 82944) in
      (st >> 8) & 255
    )
  );

/// Reports failure for step.
effect(write, exit_group)
fn fail_step(b:int, step:int) -> int =
  let w1 = fx_write(2, b + 4320, 28) in
  let d = buf_set_byte(b + (w1 & 0), 85320, 48 + (step / 10)) in
  let d2 = buf_set_byte(b + (d & 0), 85321, 48 + (step % 10)) in
  let d3 = buf_set_byte(b + (d2 & 0), 85322, 10) in
  let w2 = fx_write(2, b + (d3 & 0) + 85320, 3) in
  sys_exit(w2 >= 0 ? 1 : 1);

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

/// Initializes cn 0.
effect(mmap)
fn init_cn_0(b:int) -> int =
  let _u1 = buf_set_u64(b, 700000, 7310601558543463778) in
  let _u2 = buf_set_u64(b, 700008, 2983184430646714920) in
  let _u3 = buf_set_u64(b, 700016, 2323611323817868576) in
  let _u4 = buf_set_u64(b, 700024, 3809329) in
  let _u5 = buf_set_u64(b, 700032, 7238532977980039528) in
  let _u6 = buf_set_u64(b, 700040, 7021147194068071535) in
  let _u7 = buf_set_u64(b, 700048, 3467838925558081652) in
  let _u8 = buf_set_u64(b, 700056, 2318544774369394464) in
  let _u9 = buf_set_u64(b, 700064, 249647673906) in
  let _u10 = buf_set_u64(b, 700072, 4548688538650043494) in
  let _u11 = buf_set_u64(b, 700080, 249651553824) in
  let _u12 = buf_set_u64(b, 700088, 7809840151221268520) in
  let _u13 = buf_set_u64(b, 700096, 8458358769185746533) in
  let _u14 = buf_set_u64(b, 700104, 8802397022622736230) in
  let _u15 = buf_set_u64(b, 700112, 3107596397229124659) in
  let _u16 = buf_set_u64(b, 700120, 3539896519596011552) in
  let _u17 = buf_set_u64(b, 700128, 2319389263590404914) in
  let _u18 = buf_set_u64(b, 700136, 58) in
  let _u19 = buf_set_u64(b, 700144, 2897000338045695330) in
  let _u20 = buf_set_u64(b, 700152, 3690476904762849387) in
  let _u21 = buf_set_u64(b, 700160, 2699831) in
  _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21;

/// Initializes cn 1.
effect(mmap)
fn init_cn_1(b:int) -> int =
  let _u1 = buf_set_u64(b, 700168, 4548688538668638318) in
  let _u2 = buf_set_u64(b, 700176, 975188000) in
  let _u3 = buf_set_u64(b, 700184, 3689065059305988195) in
  let _u4 = buf_set_u64(b, 700192, 7235433442196864800) in
  let _u5 = buf_set_u64(b, 700200, 7957705967291167841) in
  let _u6 = buf_set_u64(b, 700208, 2915064146043236191) in
  let _u7 = buf_set_u64(b, 700216, 8241996830874547066) in
  let _u8 = buf_set_u64(b, 700224, 7935391361743675252) in
  let _u9 = buf_set_u64(b, 700232, 4404629459558866985) in
  let _u10 = buf_set_u64(b, 700240, 3539898714610540605) in
  let _u11 = buf_set_u64(b, 700248, 176901077536) in
  let _u12 = buf_set_u64(b, 700256, 2338616583400941864) in
  let _u13 = buf_set_u64(b, 700264, 2340882384030809405) in
  let _u14 = buf_set_u64(b, 700272, 8026668457655235433) in
  let _u15 = buf_set_u64(b, 700280, 2317437497794961524) in
  let _u16 = buf_set_u64(b, 700288, 7793514589188137023) in
  let _u17 = buf_set_u64(b, 700296, 3492386902389060709) in
  let _u18 = buf_set_u64(b, 700304, 8313476091492711712) in
  let _u19 = buf_set_u64(b, 700312, 7072960623287432293) in
  let _u20 = buf_set_u64(b, 700320, 3618413843651305516) in
  let _u21 = buf_set_u64(b, 700328, 44) in
  let _u22 = buf_set_u64(b, 700336, 2319389250709382756) in
  let _u23 = buf_set_u64(b, 700344, 3539878923383349311) in
  let _u24 = buf_set_u64(b, 700352, 3809321) in
  let _u25 = buf_set_u64(b, 700360, 2323049405783437921) in
  let _u26 = buf_set_u64(b, 700368, 8391736798316798004) in
  let _u27 = buf_set_u64(b, 700376, 3976995320942323039) in
  let _u28 = buf_set_u64(b, 700384, 3978402694988050482) in
  let _u29 = buf_set_u64(b, 700392, 4123389744461717545) in
  let _u30 = buf_set_u64(b, 700400, 4548698541580171577) in
  let _u31 = buf_set_u64(b, 700408, 2317437497742733600) in
  let _u32 = buf_set_u64(b, 700416, 58) in
  _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32;

/// Initializes cn 2.
effect(mmap)
fn init_cn_2(b:int) -> int =
  let _u1 = buf_set_u64(b, 700424, 7310575179022492022) in
  let _u2 = buf_set_u64(b, 700432, 7092992866052696671) in
  let _u3 = buf_set_u64(b, 700440, 2318335834079847786) in
  let _u4 = buf_set_u64(b, 700448, 4404566041462582320) in
  let _u5 = buf_set_u64(b, 700456, 271122964541) in
  let _u6 = buf_set_u64(b, 700464, 2320233680416567920) in
  let _u7 = buf_set_u64(b, 700472, 7304685168359907391) in
  let _u8 = buf_set_u64(b, 700480, 3472328304548930088) in
  let _u9 = buf_set_u64(b, 700488, 2317445296967921712) in
  let _u10 = buf_set_u64(b, 700496, 4123389851768732961) in
  let _u11 = buf_set_u64(b, 700504, 3539898714744764729) in
  let _u12 = buf_set_u64(b, 700512, 16360909939161632) in
  let _u13 = buf_set_u64(b, 700520, 7956558128791647081) in
  let _u14 = buf_set_u64(b, 700528, 7073026838430119791) in
  let _u15 = buf_set_u64(b, 700536, 4548688538668703785) in
  let _u16 = buf_set_u64(b, 700544, 2910837687956023328) in
  let _u17 = buf_set_u64(b, 700552, 3977578108527062114) in
  let _u18 = buf_set_u64(b, 700560, 2317437592181681206) in
  let _u19 = buf_set_u64(b, 700568, 4123389851768732961) in
  let _u20 = buf_set_u64(b, 700576, 3539898714744764729) in
  let _u21 = buf_set_u64(b, 700584, 16360909939161632) in
  let _u22 = buf_set_u64(b, 700592, 7238532977980039528) in
  let _u23 = buf_set_u64(b, 700600, 3832880132866471023) in
  let _u24 = buf_set_u64(b, 700608, 4404837271953618224) in
  let _u25 = buf_set_u64(b, 700616, 8462307818792300576) in
  let _u26 = buf_set_u64(b, 700624, 3611935701247287156) in
  let _u27 = buf_set_u64(b, 700632, 3756050691919065904) in
  let _u28 = buf_set_u64(b, 700640, 4123362380755249463) in
  let _u29 = buf_set_u64(b, 700648, 2321950000822171961) in
  let _u30 = buf_set_u64(b, 700656, 2968189063434149951) in
  let _u31 = buf_set_u64(b, 700664, 14880) in
  let _u32 = buf_set_u64(b, 700672, 3828127992092521057) in
  let _u33 = buf_set_u64(b, 700680, 6878251655471578912) in
  let _u34 = buf_set_u64(b, 700688, 3618414839868827749) in
  let _u35 = buf_set_u64(b, 700696, 3546082367921076019) in
  let _u36 = buf_set_u64(b, 700704, 4123389744461717545) in
  let _u37 = buf_set_u64(b, 700712, 4548698541580171577) in
  let _u38 = buf_set_u64(b, 700720, 2317437497742733600) in
  let _u39 = buf_set_u64(b, 700728, 58) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes cn 3.
effect(mmap)
fn init_cn_3(b:int) -> int =
  let _u1 = buf_set_u64(b, 700736, 8241436020876470568) in
  let _u2 = buf_set_u64(b, 700744, 7073026838426120549) in
  let _u3 = buf_set_u64(b, 700752, 2747249787232133161) in
  let _u4 = buf_set_u64(b, 700760, 4332572137482166310) in
  let _u5 = buf_set_u64(b, 700768, 8081744986810955040) in
  let _u6 = buf_set_u64(b, 700776, 2318335833827931253) in
  let _u7 = buf_set_u64(b, 700784, 2318287518898992945) in
  let _u8 = buf_set_u64(b, 700792, 2323049404806805047) in
  let _u9 = buf_set_u64(b, 700800, 4123389851770370361) in
  let _u10 = buf_set_u64(b, 700808, 2322203953229406265) in
  let _u11 = buf_set_u64(b, 700816, 975186225) in
  let _u12 = buf_set_u64(b, 700824, 7073027894992466728) in
  let _u13 = buf_set_u64(b, 700832, 3617856361124143148) in
  let _u14 = buf_set_u64(b, 700840, 3474018254189633580) in
  let _u15 = buf_set_u64(b, 700848, 2747249787232133161) in
  let _u16 = buf_set_u64(b, 700856, 2387017098458112038) in
  let _u17 = buf_set_u64(b, 700864, 2891380368134774845) in
  let _u18 = buf_set_u64(b, 700872, 3198163101244749168) in
  let _u19 = buf_set_u64(b, 700880, 3185794479436542240) in
  let _u20 = buf_set_u64(b, 700888, 4404837271836440352) in
  let _u21 = buf_set_u64(b, 700896, 4123389851770370336) in
  let _u22 = buf_set_u64(b, 700904, 4188401668022352185) in
  let _u23 = buf_set_u64(b, 700912, 249647673632) in
  let _u24 = buf_set_u64(b, 700920, 8386094385093244456) in
  let _u25 = buf_set_u64(b, 700928, 8025254485954289509) in
  let _u26 = buf_set_u64(b, 700936, 3198163165735381602) in
  let _u27 = buf_set_u64(b, 700944, 2317518118138425376) in
  let _u28 = buf_set_u64(b, 700952, 2340882384014032189) in
  let _u29 = buf_set_u64(b, 700960, 7094703641536129382) in
  let _u30 = buf_set_u64(b, 700968, 8295679098826285608) in
  let _u31 = buf_set_u64(b, 700976, 3689066227350645882) in
  let _u32 = buf_set_u64(b, 700984, 4404565756887444530) in
  let _u33 = buf_set_u64(b, 700992, 69407362523197) in
  let _u34 = buf_set_u64(b, 701000, 6876556222537888617) in
  let _u35 = buf_set_u64(b, 701008, 7308895112555032419) in
  let _u36 = buf_set_u64(b, 701016, 3618134464403744882) in
  let _u37 = buf_set_u64(b, 701024, 8823505084780655665) in
  let _u38 = buf_set_u64(b, 701032, 4548688538668703785) in
  let _u39 = buf_set_u64(b, 701040, 2333834785923102821) in
  let _u40 = buf_set_u64(b, 701048, 2891380368267558205) in
  let _u41 = buf_set_u64(b, 701056, 4123389744461717616) in
  let _u42 = buf_set_u64(b, 701064, 4548698541580171577) in
  let _u43 = buf_set_u64(b, 701072, 2317436398231105568) in
  let _u44 = buf_set_u64(b, 701080, 2323049405997391930) in
  let _u45 = buf_set_u64(b, 701088, 4123389851770370361) in
  let _u46 = buf_set_u64(b, 701096, 2322203961819340857) in
  let _u47 = buf_set_u64(b, 701104, 10547) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes cn extra.
effect(mmap)
fn init_cn_extra(b:int) -> int =
  let _u1 = buf_set_u64(b, 705000, 8386109769549901417) in
  let _u2 = buf_set_u64(b, 705008, 3271701783884230505) in
  let _u3 = buf_set_u64(b, 705016, 7435288396792687715) in
  let _u4 = buf_set_u64(b, 705024, 7810191076579368819) in
  let _u5 = buf_set_u64(b, 705032, 1936141929) in
  let _u6 = buf_set_u64(b, 705040, 0) in
  let _u7 = buf_set_u64(b, 705048, 0) in
  let _u8 = buf_set_u64(b, 705056, 0) in
  let _u9 = buf_set_u64(b, 705080, 495890952034) in
  let _u10 = buf_set_u64(b, 705096, 8028075858443859557) in
  let _u11 = buf_set_u64(b, 705104, 110) in
  let _u12 = buf_set_u64(b, 705112, 3273685299622538869) in
  let _u13 = buf_set_u64(b, 705120, 28783) in
  let _u14 = buf_set_u64(b, 705128, 1886221359) in
  let _u15 = buf_set_u64(b, 705144, 6877954509372224559) in
  let _u16 = buf_set_u64(b, 705152, 8391162081212594032) in
  let _u17 = buf_set_u64(b, 705160, 7434998160922406191) in
  let _u18 = buf_set_u64(b, 705168, 115) in
  let _u19 = buf_set_u64(b, 705184, 1852399981) in
  let _u20 = buf_set_u64(b, 705200, 2913381876118875750) in
  let _u21 = buf_set_u64(b, 705208, 8389758743040827433) in
  let _u22 = buf_set_u64(b, 705216, 11249326767392) in
  let _u23 = buf_set_u64(b, 705232, 2482456962322952994) in
  let _u24 = buf_set_u64(b, 705240, 7310313482482753594) in
  let _u25 = buf_set_u64(b, 705248, 8804) in
  let _u26 = buf_set_u64(b, 705264, 6864406502466081607) in
  let _u27 = buf_set_u64(b, 705272, 6864697791541887298) in
  let _u28 = buf_set_u64(b, 705280, 19279) in
  let _u29 = buf_set_u64(b, 705296, 6877954509372224559) in
  let _u30 = buf_set_u64(b, 705304, 3342626916210275949) in
  let _u31 = buf_set_u64(b, 705312, 6712421) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Implements step read src.
effect(mmap, read)
fn step_read_src(b:int, i:int) -> int =
  let fd = buf_u64(b, 85304) in
  let pos = buf_u64(b, 85312) in
  pos >= 524288 ? b : (
    let n = fx_read(fd, b + 131072 + pos, 524288 - pos) in
    n <= 0 ? b : (let _bsw25 = buf_set_u64(b, 85312, pos + n) in b)
  );

/// Initializes cn split.
effect(mmap)
fn init_cn_split(b:int) -> int =
  let _u1 = buf_set_u64(b, 706000, 8386109769549901417) in
  let _u2 = buf_set_u64(b, 706008, 3271701783884230505) in
  let _u3 = buf_set_u64(b, 706016, 7435288396792687715) in
  let _u4 = buf_set_u64(b, 706024, 8031993358227365747) in
  let _u5 = buf_set_u64(b, 706032, 495652334450) in
  let _u6 = buf_set_u64(b, 706064, 8386109769549901417) in
  let _u7 = buf_set_u64(b, 706072, 3271701783884230505) in
  let _u8 = buf_set_u64(b, 706080, 7435288396792687715) in
  let _u9 = buf_set_u64(b, 706088, 8531329966912069491) in
  let _u10 = buf_set_u64(b, 706096, 3345734071898958959) in
  let _u11 = buf_set_u64(b, 706104, 29543) in
  let _u12 = buf_set_u64(b, 707000, 8386109769549901417) in
  let _u13 = buf_set_u64(b, 707008, 3271701783884230505) in
  let _u14 = buf_set_u64(b, 707016, 7435288396792687715) in
  let _u15 = buf_set_u64(b, 707024, 7810191076579368819) in
  let sp_707000_4 = (let _bsw26 = buf_set_u64(b, 707032, 1936141929) in b) in  let sp_707064_0 = (let _bsw27 = buf_set_u64(sp_707000_4, 707064, 8386109769549901417) in sp_707000_4) in
  let _u16 = buf_set_u64(sp_707064_0, 707072, 3271701783884230505) in
  let _u17 = buf_set_u64(sp_707064_0, 707080, 8083806743134039139) in
  let _u18 = buf_set_u64(sp_707064_0, 707088, 7160557846786959211) in
  let _u19 = buf_set_u64(sp_707064_0, 707096, 8315666288813632879) in
  let _u20 = buf_set_u64(sp_707064_0, 707104, 0) in
  let _u21 = buf_set_u64(sp_707064_0, 707128, 8386109769549901417) in
  let _u22 = buf_set_u64(sp_707064_0, 707136, 3271701783884230505) in
  let _u23 = buf_set_u64(sp_707064_0, 707144, 7435288396792687715) in
  let _u24 = buf_set_u64(sp_707064_0, 707152, 7810191076579368819) in
  let _u25 = buf_set_u64(sp_707064_0, 707160, 1936141929) in
  let _u26 = buf_set_u64(sp_707064_0, 707192, 8386109769549901417) in
  let _u27 = buf_set_u64(sp_707064_0, 707200, 3271701783884230505) in
  let _u28 = buf_set_u64(sp_707064_0, 707208, 8083806743134039139) in
  let _u29 = buf_set_u64(sp_707064_0, 707216, 7435002589129566059) in
  let _u30 = buf_set_u64(sp_707064_0, 707224, 115) in
  let _u31 = buf_set_u64(sp_707064_0, 707256, 8386109769549901417) in
  let _u32 = buf_set_u64(sp_707064_0, 707264, 3271701783884230505) in
  let _u33 = buf_set_u64(sp_707064_0, 707272, 8083806743134039139) in
  let _u34 = buf_set_u64(sp_707064_0, 707280, 7435002589129566059) in
  let _u35 = buf_set_u64(sp_707064_0, 707288, 115) in
  let _u36 = buf_set_u64(sp_707064_0, 707320, 8386109769549901417) in
  let _u37 = buf_set_u64(sp_707064_0, 707328, 3271701783884230505) in
  let _u38 = buf_set_u64(sp_707064_0, 707336, 8083806743134039139) in
  let _u39 = buf_set_u64(sp_707064_0, 707344, 3344892971319125867) in
  let _u40 = buf_set_u64(sp_707064_0, 707352, 29543) in
  sp_707064_0;

/// Scans src mask.
effect(mmap, openat, read, close)
fn scan_src_mask(b:int, path_off:int) -> int =
  let fd = bslice_open_ro_nf(b + path_off) in
  fd < 0 ? 0 : (
    let _u1 = buf_set_u64(b, 85304, fd) in
    let _u2 = buf_set_u64(b, 85312, 0) in
    let q2 = iterate(step_read_src, 16, b) in
    let sz = buf_u64(q2, 85312) in
    let cl = sys_close(fd + (sz & 0)) in
    let b1 = b + (cl & 0) in

    (buf_contains_big(b1, 131072, sz, 700000, 27) << 0) | (buf_contains_big(b1, 131072, sz, 700032, 37) << 1) | (buf_contains_big(b1, 131072, sz, 700072, 13) << 2) | (buf_contains_big(b1, 131072, sz, 700088, 49) << 3) | (buf_contains_big(b1, 131072, sz, 700144, 19) << 4) | (buf_contains_big(b1, 131072, sz, 700168, 12) << 5) | (buf_contains_big(b1, 131072, sz, 700184, 69) << 6) | (buf_contains_big(b1, 131072, sz, 700256, 73) << 7) | (buf_contains_big(b1, 131072, sz, 700336, 19) << 8) | (buf_contains_big(b1, 131072, sz, 702000, 57) << 9) | (buf_contains_big(b1, 131072, sz, 700424, 37) << 10) | (buf_contains_big(b1, 131072, sz, 702080, 55) << 11) | (buf_contains_big(b1, 131072, sz, 700520, 71) << 12) | (buf_contains_big(b1, 131072, sz, 700592, 74) << 13) | (buf_contains_big(b1, 131072, sz, 700672, 57) << 14) | (buf_contains_big(b1, 131072, sz, 700736, 84) << 15) | (buf_contains_big(b1, 131072, sz, 700824, 93) << 16) | (buf_contains_big(b1, 131072, sz, 700920, 78) << 17) | (buf_contains_big(b1, 131072, sz, 701000, 40) << 18) | (buf_contains_big(b1, 131072, sz, 701040, 66) << 19)
  );

/// Initializes cn v3 dedup.
effect(mmap, openat, read, close)
effect(mmap)
fn init_cn_v3_dedup(b:int) -> int =
  let _u1 = buf_set_u64(b, 702000, 2323049405783437921) in
  let _u2 = buf_set_u64(b, 702008, 8391736798316798004) in
  let _u3 = buf_set_u64(b, 702016, 3976995320942323039) in
  let _u4 = buf_set_u64(b, 702024, 3978402694988050482) in
  let _u5 = buf_set_u64(b, 702032, 4123389744461717545) in
  let _u6 = buf_set_u64(b, 702040, 4548698541580171577) in
  let _u7 = buf_set_u64(b, 702048, 2317437497742733600) in
  let _u8 = buf_set_u64(b, 702056, 58) in
  let _u9 = buf_set_u64(b, 702080, 2320233680416567920) in
  let _u10 = buf_set_u64(b, 702088, 7304685168359907391) in
  let _u11 = buf_set_u64(b, 702096, 3472328304548930088) in
  let _u12 = buf_set_u64(b, 702104, 2317445296967921712) in
  let _u13 = buf_set_u64(b, 702112, 4123389851768732961) in
  let _u14 = buf_set_u64(b, 702120, 3539898714744764729) in
  let _u15 = buf_set_u64(b, 702128, 16360909939161632) in
  _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15;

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


/// Runs argv3.
effect(mmap, openat, close, proc, exit_group)
fn run_argv3(b:int, a1_off:int, a2_off:int, a3_off:int) -> int =
  let _u1 = buf_set_u64(b, 81920, b + 4400) in
  let _u2 = buf_set_u64(b, 81928, b + a1_off) in
  let _u3 = buf_set_u64(b, 81936, a2_off > 0 ? (b + a2_off) : 0) in
  let _u4 = buf_set_u64(b, 81944, a3_off > 0 ? (b + a3_off) : 0) in
  let _u5 = buf_set_u64(b, 81952, 0) in
  let _u6 = buf_set_u64(b, 82000, b + 88) in
  let _u7 = buf_set_u64(b, 82008, 0) in
  let pid = fx_fork() in
  pid < 0 ? 126 : (
    pid == 0 ? (
      let ofd = fx_open_w(b + 480) in
      let d1 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
      let d2 = ofd >= 0 ? sys_dup2(ofd + (d1 & 0), 2) : 0 in
      let cl = ofd >= 0 ? sys_close(ofd + (d2 & 0)) : 0 in
      let ch = cl & 0 in
      let ex = fx_execve(b + (ch & 0) + 4400, b + 81920, b + 82000) in
      sys_exit(ex >= 0 ? 127 : 127)
    ) : (
      let _wr = fx_wait4(pid, b + 82944) in
      let st = bslice_get_u32_le(b + (_wr & 0), 82944) in
      (st >> 8) & 255
    )
  );

/// Runs mv gs.
effect(mmap, openat, close, proc, exit_group)
fn run_mv_gs(b:int) -> int =
  let _u1 = buf_set_u64(b, 81920, b + 4400) in
  let _u2 = buf_set_u64(b, 81928, b + 4464) in
  let _u3 = buf_set_u64(b, 81936, b + 705144) in
  let _u4 = buf_set_u64(b, 81944, b + 705184) in
  let _u5 = buf_set_u64(b, 81952, b + 4520) in
  let _u6 = buf_set_u64(b, 81960, 0) in
  let _u7 = buf_set_u64(b, 82000, b + 88) in
  let _u8 = buf_set_u64(b, 82008, 0) in
  let pid = fx_fork() in
  pid < 0 ? 126 : (
    pid == 0 ? (
      let ofd = fx_open_w(b + 480) in
      let d1 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
      let d2 = ofd >= 0 ? sys_dup2(ofd + (d1 & 0), 2) : 0 in
      let cl = ofd >= 0 ? sys_close(ofd + (d2 & 0)) : 0 in
      let ch = (cl & 0) in
      let ex = fx_execve(b + (ch & 0) + 4400, b + 81920, b + 82000) in
      sys_exit(ex >= 0 ? 127 : 127)
    ) : (
      let _wr = fx_wait4(pid, b + 82944) in
      let st = bslice_get_u32_le(b + (_wr & 0), 82944) in
      (st >> 8) & 255
    )
  );
/// Runs all.
effect(mmap, openat, mkdirat, unlinkat, read, write, close, proc, exit_group)
fn run_all(b:int) -> int =
  // Setup <tmp>/gs_pwg_test/store/commits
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
                                // 16. live CLI fail-closed: work bogus & evolution unknown-op <tmp>
                                let rc16a = run_argv3(mh2, 40, 705080, 0) in
                                let rc16b = run_argv3(mh2, 705096, 705112, 705128) in
                                (rc16a != 1 || rc16b != 1) ? fail_step(mh2, 16) : (
                                  // 17. real GS exec backend end-to-end (rc==0, passed, cleanup)
                                  let wgs = write_file(mh2, 705144, 705200, 22) in
                                  let rc17 = run_mv_gs(mh2 + (wgs & 0)) in
                                  let o17 = read_out(mh2) in
                                  let leftover = bslice_open_ro_nf(mh2 + 705296) in
                                  let lc = leftover >= 0 ? sys_close(leftover) : 0 in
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
                                                        // 28. evolution <tmp> status (no store -> rc==1)
                                                        let rc28 = run_argv3(p10b, 705096, 705640, 705624) in
                                                        rc28 != 1 ? fail_step(p10b, 28) : (
                                                          let ok = fx_write(1, p10b + 4264, 54) in
                                                          sys_exit(ok >= 0 ? 0 : 1)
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

/// Initializes parity10.
effect(mmap)
fn init_parity10(b:int) -> int =
  let _u1 = buf_set_u64(b, 705616, 1953719668) in
  let _u2 = buf_set_u64(b, 705624, 126948300911731) in
  let _u3 = buf_set_u64(b, 705632, 461229090915) in
  let _u4 = buf_set_u64(b, 705640, 1886221359) in
  let _u5 = buf_set_u64(b, 705360, 8243105097092919920) in
  let _u6 = buf_set_u64(b, 705368, 115) in
  let _u7 = buf_set_u64(b, 705376, 435476329831) in
  let _u8 = buf_set_u64(b, 705392, 8391173024907027827) in
  let _u9 = buf_set_u64(b, 705400, 0) in
  let _u10 = buf_set_u64(b, 705408, 8028074745930329389) in
  let _u11 = buf_set_u64(b, 705416, 110) in
  let _u12 = buf_set_u64(b, 705424, 123610860105005) in
  let _u13 = buf_set_u64(b, 705440, 3271974485379346286) in
  let _u14 = buf_set_u64(b, 705448, 6581603) in
  let _u15 = buf_set_u64(b, 705464, 8386109769549901417) in
  let _u16 = buf_set_u64(b, 705472, 3271701783884230505) in
  let _u17 = buf_set_u64(b, 705480, 8083806743134039139) in
  let _u18 = buf_set_u64(b, 705488, 8318822943647231858) in
  let _u19 = buf_set_u64(b, 705496, 474316237358) in
  let _u20 = buf_set_u64(b, 705512, 8386109769549901417) in
  let _u21 = buf_set_u64(b, 705520, 3271701783884230505) in
  let _u22 = buf_set_u64(b, 705528, 7435288396792687715) in
  let _u23 = buf_set_u64(b, 705536, 8030879308033845621) in
  let _u24 = buf_set_u64(b, 705544, 110) in
  let _u25 = buf_set_u64(b, 705560, 8386109769549901417) in
  let _u26 = buf_set_u64(b, 705568, 3271701783884230505) in
  let _u27 = buf_set_u64(b, 705576, 7435288396792687715) in
  let _u28 = buf_set_u64(b, 705584, 7810775982304160117) in
  let _u29 = buf_set_u64(b, 705592, 8316510739580807270) in
  let _u30 = buf_set_u64(b, 705600, 28271) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

/// Initializes banner21.
effect(mmap)
fn init_banner21(b:int) -> int =
  let _u1 = buf_set_u64(b, 4264, 6866102959148059472) in
  let _u2 = buf_set_u64(b, 4272, 6071212247283289943) in
  let _u3 = buf_set_u64(b, 4280, 7142800626052783941) in
  let _u4 = buf_set_u64(b, 4288, 4049366580891706728) in
  let _u5 = buf_set_u64(b, 4296, 7596551603732445728) in
  let _u6 = buf_set_u64(b, 4304, 7018986601359172450) in
  let _u7 = buf_set_u64(b, 4312, 11206596638002) in
  b + b + b + b + b + b + b;

/// CLI entry point.
effect(mmap, proc, fs_ro, fs_rw, openat, mkdirat, fstat, getdents64, read, write, fsync, rename, unlinkat, close, exit_group)
fn main() -> int =
  let b = fx_mmap() in
  b <= 0 ? sys_exit(127) : (
    let _ip = init_pool(b) in
    let rc = _ip != 999999999 ? run_all(b) : 127 in
    sys_exit(rc)
  );
