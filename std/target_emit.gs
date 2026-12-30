// std/target_emit.gs — Canonical Contour 4 pure-GS zero-libc multi-arch emitter CLI (v5 — adds multi-function recursive + arena/slice-backed fib_rec/arena_fill_and_sum).
// Loop + call-frame lowering atop std/slice.gs & std/target_{abi,header,layout}.gs:
//   - fn sum_to(n) { acc = 0; for (i = 1; i <= n; i++) acc += i; return acc; }
//   - x86_64-linux-elf64  (162 B: _start calls sum_to with push rbp / mov rbp,rsp / pop rbp / ret frame + jg loop)
//   - aarch64-linux-elf64 (184 B: _start bl sum_to with stp x29,x30 / mov x29,sp / ldp x29,x30 / ret frame + b.gt loop)
//   - wasm32-mvp          (79 B:  WASM32 MVP exporting sum_to(i32)->i32 with block/loop/br_if structured loop)
// Emits <tmp>/gs_emit_sum_{x86_64_hi,x86_64_lo,aarch64_hi,aarch64_lo}.elf and <tmp>/gs_emit_sum_wasm32.wasm.
// Compile sequentially with nice -n 10 using --cli (preserves REPO_ELF_COUNT=7).

/// Read unsigned byte from target emit buffer at offset.
effect(mmap) fn temit_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Write unsigned byte into target emit buffer at offset.
effect(mmap) fn temit_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// [target emit] temit put16le. Params: (b, o, v). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_put16le(b:int, o:int, v:int) -> int =
  let _0 = temit_sb(b, o, v & 255) in
  let _1 = temit_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

/// [target emit] temit put32le. Params: (b, o, v). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_put32le(b:int, o:int, v:int) -> int =
  let r = o & 7 in
  r <= 4 ? (
    let a = o & -8 in
    let sh = r << 3 in
    let mask = 4294967295 << sh in
    buf_set_u64(b, a, (buf_u64(b, a) & (mask ^ -1)) | ((v & 4294967295) << sh)) & 0
  ) : (
    let _0 = temit_sb(b, o, v & 255) in
    let _1 = temit_sb(b, o + 1, (v >> 8) & 255) in
    let _2 = temit_sb(b, o + 2, (v >> 16) & 255) in
    let _3 = temit_sb(b, o + 3, (v >> 24) & 255) in
    (_0 + _1 + _2 + _3) & 0
  );

/// [target emit] temit put64le. Params: (b, o, lo, hi). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_put64le(b:int, o:int, lo:int, hi:int) -> int =
  buf_set_u64(b, o, (lo & 4294967295) | ((hi & 4294967295) << 32)) & 0;

/// [target emit] temit get16le. Params: (b, o). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_get16le(b:int, o:int) -> int =
  temit_u8(b, o) + (temit_u8(b, o + 1) << 8);

/// [target emit] temit get32le. Params: (b, o). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_get32le(b:int, o:int) -> int =
  let r = o & 7 in
  r <= 4 ? ((buf_u64(b, o & -8) >> (r << 3)) & 4294967295) :
  (temit_u8(b, o) | (temit_u8(b, o + 1) << 8) | (temit_u8(b, o + 2) << 16) | (temit_u8(b, o + 3) << 24));

/// [target emit] temit get64le. Params: (b, o). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_get64le(b:int, o:int) -> int = buf_u64(b, o);

/// [target emit] temit zero s. Params: (acc, i, b). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_zero_s(acc:int, i:int, b:int) -> int =
  acc + (temit_sb(b, i, 0) & 0);

/// [target emit] temit zero. Params: (b, n). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_zero(b:int, n:int) -> int =
  iterate(temit_zero_s, n, 0, b) & 0;

/// [target emit] temit elf64 hdr. Params: (buf, e_machine, filesz). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_elf64_hdr(buf:int, e_machine:int, filesz:int) -> int =
  let _z = temit_zero(buf, 120) in
  let _m0 = temit_sb(buf + (_z & 0), 0, 127) in
  let _m1 = temit_sb(buf + (_m0 & 0), 1, 69) in
  let _m2 = temit_sb(buf + (_m1 & 0), 2, 76) in
  let _m3 = temit_sb(buf + (_m2 & 0), 3, 70) in
  let _c0 = temit_sb(buf + (_m3 & 0), 4, 2) in
  let _d0 = temit_sb(buf + (_c0 & 0), 5, 1) in
  let _v0 = temit_sb(buf + (_d0 & 0), 6, 1) in
  let _et = temit_put16le(buf + (_v0 & 0), 16, 2) in
  let _em = temit_put16le(buf + (_et & 0), 18, e_machine) in
  let _ev = temit_put32le(buf + (_em & 0), 20, 1) in
  let _en = temit_put64le(buf + (_ev & 0), 24, 4194424, 0) in
  let _po = temit_put64le(buf + (_en & 0), 32, 64, 0) in
  let _eh = temit_put16le(buf + (_po & 0), 52, 64) in
  let _pe = temit_put16le(buf + (_eh & 0), 54, 56) in
  let _pn = temit_put16le(buf + (_pe & 0), 56, 1) in
  let _se = temit_put16le(buf + (_pn & 0), 58, 64) in
  let _pt = temit_put32le(buf + (_se & 0), 64, 1) in
  let _pf = temit_put32le(buf + (_pt & 0), 68, 5) in
  let _of = temit_put64le(buf + (_pf & 0), 72, 0, 0) in
  let _va = temit_put64le(buf + (_of & 0), 80, 4194304, 0) in
  let _pa = temit_put64le(buf + (_va & 0), 88, 4194304, 0) in
  let _fs = temit_put64le(buf + (_pa & 0), 96, filesz, 0) in
  let _ms = temit_put64le(buf + (_fs & 0), 104, filesz, 0) in
  let _al = temit_put64le(buf + (_ms & 0), 112, 4096, 0) in
  120 + (_al & 0);

// x86_64-linux-elf64 (162 B = 120 B hdr + 19 B _start + 23 B sum_to)
// _start: mov edi,n; call sum_to(+9); mov edi,eax; mov eax,60; syscall
// sum_to: push rbp; mov rbp,rsp; xor eax,eax; mov ecx,1; loop: cmp ecx,edi; jg +6; add eax,ecx; inc ecx; jmp -10; pop rbp; ret
/// [target emit] temit build x86 64 sum. Params: (buf, n). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_build_x86_64_sum(buf:int, n:int) -> int =
  let _h = temit_elf64_hdr(buf, 62, 162) in
  let c = buf + 120 + (_h & 0) in
  let _0 = temit_sb(c, 0, 191) in
  let _1 = temit_put32le(c + (_0 & 0), 1, n & 255) in
  let _2 = temit_sb(c + (_1 & 0), 5, 232) in
  let _3 = temit_put32le(c + (_2 & 0), 6, 9) in
  let _4 = temit_sb(c + (_3 & 0), 10, 137) in
  let _5 = temit_sb(c + (_4 & 0), 11, 199) in
  let _6 = temit_sb(c + (_5 & 0), 12, 184) in
  let _7 = temit_put32le(c + (_6 & 0), 13, 60) in
  let _8 = temit_sb(c + (_7 & 0), 17, 15) in
  let _9 = temit_sb(c + (_8 & 0), 18, 5) in
  let _a = temit_sb(c + (_9 & 0), 19, 85) in
  let _b = temit_sb(c + (_a & 0), 20, 72) in
  let _c = temit_sb(c + (_b & 0), 21, 137) in
  let _d = temit_sb(c + (_c & 0), 22, 229) in
  let _e = temit_sb(c + (_d & 0), 23, 49) in
  let _f = temit_sb(c + (_e & 0), 24, 192) in
  let _g = temit_sb(c + (_f & 0), 25, 185) in
  let _i = temit_put32le(c + (_g & 0), 26, 1) in
  let _j = temit_sb(c + (_i & 0), 30, 57) in
  let _k = temit_sb(c + (_j & 0), 31, 249) in
  let _l = temit_sb(c + (_k & 0), 32, 127) in
  let _m = temit_sb(c + (_l & 0), 33, 6) in
  let _p = temit_sb(c + (_m & 0), 34, 1) in
  let _q = temit_sb(c + (_p & 0), 35, 200) in
  let _r = temit_sb(c + (_q & 0), 36, 255) in
  let _s = temit_sb(c + (_r & 0), 37, 193) in
  let _t = temit_sb(c + (_s & 0), 38, 235) in
  let _u = temit_sb(c + (_t & 0), 39, 246) in
  let _v = temit_sb(c + (_u & 0), 40, 93) in
  let _w = temit_sb(c + (_v & 0), 41, 195) in
  162 + (_w & 0);

// aarch64-linux-elf64 (184 B = 120 B hdr + 16 B _start + 48 B sum_to)
/// [target emit] temit build aarch64 sum. Params: (buf, n). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_build_aarch64_sum(buf:int, n:int) -> int =
  let _h = temit_elf64_hdr(buf, 183, 184) in
  let c = buf + 120 + (_h & 0) in
  let _0 = temit_put32le(c, 0, (0 - 763363328) | ((n & 255) << 5)) in
  let _1 = temit_put32le(c + (_0 & 0), 4, 0 - 1811939325) in
  let _2 = temit_put32le(c + (_1 & 0), 8, 0 - 763360344) in
  let _3 = temit_put32le(c + (_2 & 0), 12, 0 - 738197503) in
  let _4 = temit_put32le(c + (_3 & 0), 16, 0 - 1447068675) in
  let _5 = temit_put32le(c + (_4 & 0), 20, 0 - 1862269955) in
  let _6 = temit_put32le(c + (_5 & 0), 24, 0 - 763363327) in
  let _7 = temit_put32le(c + (_6 & 0), 28, 0 - 763363294) in
  let _8 = temit_put32le(c + (_7 & 0), 32, 0 - 352321441) in
  let _9 = temit_put32le(c + (_8 & 0), 36, 1409286284) in
  let _a = temit_put32le(c + (_9 & 0), 40, 0 - 1962803167) in
  let _b = temit_put32le(c + (_a & 0), 44, 0 - 1862269886) in
  let _c = temit_put32le(c + (_b & 0), 48, 402653180) in
  let _d = temit_put32le(c + (_c & 0), 52, 0 - 1442774048) in
  let _e = temit_put32le(c + (_d & 0), 56, 0 - 1463714819) in
  let _f = temit_put32le(c + (_e & 0), 60, 0 - 698416192) in
  184 + (_f & 0);

// wasm32-mvp (79 B): exports sum_to(i32)->i32 with block/loop/br_if
/// [target emit] temit build wasm32 sum. Params: (buf). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_build_wasm32_sum(buf:int) -> int =
  let _00 = temit_sb(buf, 0, 0) in
  let _01 = temit_sb(buf + (_00 & 0), 1, 97) in
  let _02 = temit_sb(buf + (_01 & 0), 2, 115) in
  let _03 = temit_sb(buf + (_02 & 0), 3, 109) in
  let _04 = temit_put32le(buf + (_03 & 0), 4, 1) in
  let _08 = temit_sb(buf + (_04 & 0), 8, 1) in
  let _09 = temit_sb(buf + (_08 & 0), 9, 6) in
  let _0a = temit_sb(buf + (_09 & 0), 10, 1) in
  let _0b = temit_sb(buf + (_0a & 0), 11, 96) in
  let _0c = temit_sb(buf + (_0b & 0), 12, 1) in
  let _0d = temit_sb(buf + (_0c & 0), 13, 127) in
  let _0e = temit_sb(buf + (_0d & 0), 14, 1) in
  let _0f = temit_sb(buf + (_0e & 0), 15, 127) in
  let _10 = temit_sb(buf + (_0f & 0), 16, 3) in
  let _11 = temit_sb(buf + (_10 & 0), 17, 2) in
  let _12 = temit_sb(buf + (_11 & 0), 18, 1) in
  let _13 = temit_sb(buf + (_12 & 0), 19, 0) in
  let _14 = temit_sb(buf + (_13 & 0), 20, 7) in
  let _15 = temit_sb(buf + (_14 & 0), 21, 10) in
  let _16 = temit_sb(buf + (_15 & 0), 22, 1) in
  let _17 = temit_sb(buf + (_16 & 0), 23, 6) in
  let _18 = temit_sb(buf + (_17 & 0), 24, 115) in
  let _19 = temit_sb(buf + (_18 & 0), 25, 117) in
  let _1a = temit_sb(buf + (_19 & 0), 26, 109) in
  let _1b = temit_sb(buf + (_1a & 0), 27, 95) in
  let _1c = temit_sb(buf + (_1b & 0), 28, 116) in
  let _1d = temit_sb(buf + (_1c & 0), 29, 111) in
  let _1e = temit_sb(buf + (_1d & 0), 30, 0) in
  let _1f = temit_sb(buf + (_1e & 0), 31, 0) in
  let _20 = temit_sb(buf + (_1f & 0), 32, 10) in
  let _21 = temit_sb(buf + (_20 & 0), 33, 45) in
  let _22 = temit_sb(buf + (_21 & 0), 34, 1) in
  let _23 = temit_sb(buf + (_22 & 0), 35, 43) in
  let _24 = temit_sb(buf + (_23 & 0), 36, 1) in
  let _25 = temit_sb(buf + (_24 & 0), 37, 2) in
  let _26 = temit_sb(buf + (_25 & 0), 38, 127) in
  let _27 = temit_sb(buf + (_26 & 0), 39, 65) in
  let _28 = temit_sb(buf + (_27 & 0), 40, 0) in
  let _29 = temit_sb(buf + (_28 & 0), 41, 33) in
  let _2a = temit_sb(buf + (_29 & 0), 42, 1) in
  let _2b = temit_sb(buf + (_2a & 0), 43, 65) in
  let _2c = temit_sb(buf + (_2b & 0), 44, 1) in
  let _2d = temit_sb(buf + (_2c & 0), 45, 33) in
  let _2e = temit_sb(buf + (_2d & 0), 46, 2) in
  let _2f = temit_sb(buf + (_2e & 0), 47, 2) in
  let _30 = temit_sb(buf + (_2f & 0), 48, 64) in
  let _31 = temit_sb(buf + (_30 & 0), 49, 3) in
  let _32 = temit_sb(buf + (_31 & 0), 50, 64) in
  let _33 = temit_sb(buf + (_32 & 0), 51, 32) in
  let _34 = temit_sb(buf + (_33 & 0), 52, 2) in
  let _35 = temit_sb(buf + (_34 & 0), 53, 32) in
  let _36 = temit_sb(buf + (_35 & 0), 54, 0) in
  let _37 = temit_sb(buf + (_36 & 0), 55, 74) in
  let _38 = temit_sb(buf + (_37 & 0), 56, 13) in
  let _39 = temit_sb(buf + (_38 & 0), 57, 1) in
  let _3a = temit_sb(buf + (_39 & 0), 58, 32) in
  let _3b = temit_sb(buf + (_3a & 0), 59, 1) in
  let _3c = temit_sb(buf + (_3b & 0), 60, 32) in
  let _3d = temit_sb(buf + (_3c & 0), 61, 2) in
  let _3e = temit_sb(buf + (_3d & 0), 62, 106) in
  let _3f = temit_sb(buf + (_3e & 0), 63, 33) in
  let _40 = temit_sb(buf + (_3f & 0), 64, 1) in
  let _41 = temit_sb(buf + (_40 & 0), 65, 32) in
  let _42 = temit_sb(buf + (_41 & 0), 66, 2) in
  let _43 = temit_sb(buf + (_42 & 0), 67, 65) in
  let _44 = temit_sb(buf + (_43 & 0), 68, 1) in
  let _45 = temit_sb(buf + (_44 & 0), 69, 106) in
  let _46 = temit_sb(buf + (_45 & 0), 70, 33) in
  let _47 = temit_sb(buf + (_46 & 0), 71, 2) in
  let _48 = temit_sb(buf + (_47 & 0), 72, 12) in
  let _49 = temit_sb(buf + (_48 & 0), 73, 0) in
  let _4a = temit_sb(buf + (_49 & 0), 74, 11) in
  let _4b = temit_sb(buf + (_4a & 0), 75, 11) in
  let _4c = temit_sb(buf + (_4b & 0), 76, 32) in
  let _4d = temit_sb(buf + (_4c & 0), 77, 1) in
  let _4e = temit_sb(buf + (_4d & 0), 78, 11) in
  79 + (_4e & 0);

// Multi-function recursive fib_rec + arena/slice-backed arena_fill_and_sum
/// [target emit] temit build x86 64 afib. Params: (buf, n). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_build_x86_64_afib(buf:int, n:int) -> int =
  let _h = temit_elf64_hdr(buf, 62, 256) in
  let c = buf + 120 + (_h & 0) in
  let _p0 = temit_put32le(c, 0, 1089241928) in
  let _p1 = temit_put32le(c + (_p0 & 0), 4, (0 - 1092122296)) in
  let _p2 = temit_put32le(c + (_p1 & 0), 8, n & 255) in
  let _p3 = temit_put32le(c + (_p2 & 0), 12, 2536) in
  let _p4 = temit_put32le(c + (_p3 & 0), 16, (0 - 1194882816)) in
  let _p5 = temit_put32le(c + (_p4 & 0), 20, 60) in
  let _p6 = temit_put32le(c + (_p5 & 0), 24, 1213531407) in
  let _p7 = temit_put32le(c + (_p6 & 0), 28, 1096017289) in
  let _p8 = temit_put32le(c + (_p7 & 0), 32, 1096106324) in
  let _p9 = temit_put32le(c + (_p8 & 0), 36, (0 - 58111658)) in
  let _p10 = temit_put32le(c + (_p9 & 0), 40, 838175041) in
  let _p11 = temit_put32le(c + (_p10 & 0), 44, (0 - 348568357)) in
  let _p12 = temit_put32le(c + (_p11 & 0), 48, (0 - 544665731)) in
  let _p13 = temit_put32le(c + (_p12 & 0), 52, 8936) in
  let _p14 = temit_put32le(c + (_p13 & 0), 56, 76103936) in
  let _p15 = temit_put32le(c + (_p14 & 0), 60, (0 - 339476580)) in
  let _p16 = temit_put32le(c + (_p15 & 0), 64, 834679276) in
  let _p17 = temit_put32le(c + (_p16 & 0), 68, (0 - 348568357)) in
  let _p18 = temit_put32le(c + (_p17 & 0), 72, 54593661) in
  let _p19 = temit_put32le(c + (_p18 & 0), 76, (0 - 1006658556)) in
  let _p20 = temit_put32le(c + (_p19 & 0), 80, 1581380587) in
  let _p21 = temit_put32le(c + (_p20 & 0), 84, 1547787585) in
  let _p22 = temit_put32le(c + (_p21 & 0), 88, 1438866779) in
  let _p23 = temit_put32le(c + (_p22 & 0), 92, 1407551816) in
  let _p24 = temit_put32le(c + (_p23 & 0), 96, (0 - 8170431)) in
  let _p25 = temit_put32le(c + (_p24 & 0), 100, (0 - 1996194047)) in
  let _p26 = temit_put32le(c + (_p25 & 0), 104, (0 - 1994855432)) in
  let _p27 = temit_put32le(c + (_p26 & 0), 108, (0 - 8679941)) in
  let _p28 = temit_put32le(c + (_p27 & 0), 112, (0 - 6424)) in
  let _p29 = temit_put32le(c + (_p28 & 0), 116, (0 - 997637633)) in
  let _p30 = temit_put32le(c + (_p29 & 0), 120, (0 - 385975411)) in
  let _p31 = temit_put32le(c + (_p30 & 0), 124, (0 - 37)) in
  let _p32 = temit_put32le(c + (_p31 & 0), 128, 1105199428) in
  let _p33 = temit_put32le(c + (_p32 & 0), 132, (0 - 1017291940)) in
  256 + (_p33 & 0);

/// [target emit] temit build aarch64 afib. Params: (buf, n). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_build_aarch64_afib(buf:int, n:int) -> int =
  let _h = temit_elf64_hdr(buf, 183, 304) in
  let c = buf + 120 + (_h & 0) in
  let _p0 = temit_put32le(c, 0, (0 - 788462593)) in
  let _p1 = temit_put32le(c + (_p0 & 0), 4, (0 - 1862269984)) in
  let _p2 = temit_put32le(c + (_p1 & 0), 8, 1384120321 | ((n & 255) << 5)) in
  let _p3 = temit_put32le(c + (_p2 & 0), 12, (0 - 1811939325)) in
  let _p4 = temit_put32le(c + (_p3 & 0), 16, 1384123304) in
  let _p5 = temit_put32le(c + (_p4 & 0), 20, (0 - 738197503)) in
  let _p6 = temit_put32le(c + (_p5 & 0), 24, (0 - 1447199747)) in
  let _p7 = temit_put32le(c + (_p6 & 0), 28, (0 - 1459530765)) in
  let _p8 = temit_put32le(c + (_p7 & 0), 32, (0 - 1459463179)) in
  let _p9 = temit_put32le(c + (_p8 & 0), 36, (0 - 1442839565)) in
  let _p10 = temit_put32le(c + (_p9 & 0), 40, 704709620) in
  let _p11 = temit_put32le(c + (_p10 & 0), 44, 1384120341) in
  let _p12 = temit_put32le(c + (_p11 & 0), 48, 1796473535) in
  let _p13 = temit_put32le(c + (_p12 & 0), 52, 1409286346) in
  let _p14 = temit_put32le(c + (_p13 & 0), 56, 706020320) in
  let _p15 = temit_put32le(c + (_p14 & 0), 60, (0 - 1811939312)) in
  let _p16 = temit_put32le(c + (_p15 & 0), 64, (0 - 1204454816)) in
  let _p17 = temit_put32le(c + (_p16 & 0), 68, 285214389) in
  let _p18 = temit_put32le(c + (_p17 & 0), 72, 402653178) in
  let _p19 = temit_put32le(c + (_p18 & 0), 76, 1384120320) in
  let _p20 = temit_put32le(c + (_p19 & 0), 80, 1384120341) in
  let _p21 = temit_put32le(c + (_p20 & 0), 84, 1796473535) in
  let _p22 = temit_put32le(c + (_p21 & 0), 88, 1409286314) in
  let _p23 = temit_put32le(c + (_p22 & 0), 92, (0 - 1200260490)) in
  let _p24 = temit_put32le(c + (_p23 & 0), 96, 185991168) in
  let _p25 = temit_put32le(c + (_p24 & 0), 100, 285214389) in
  let _p26 = temit_put32le(c + (_p25 & 0), 104, 402653179) in
  let _p27 = temit_put32le(c + (_p26 & 0), 108, (0 - 1455268875)) in
  let _p28 = temit_put32le(c + (_p27 & 0), 112, (0 - 1455336461)) in
  let _p29 = temit_put32le(c + (_p28 & 0), 116, (0 - 1463583747)) in
  let _p30 = temit_put32le(c + (_p29 & 0), 120, (0 - 698416192)) in
  let _p31 = temit_put32le(c + (_p30 & 0), 124, (0 - 1447134211)) in
  let _p32 = temit_put32le(c + (_p31 & 0), 128, (0 - 1459530765)) in
  let _p33 = temit_put32le(c + (_p32 & 0), 132, 1895826463) in
  let _p34 = temit_put32le(c + (_p33 & 0), 136, 1409286220) in
  let _p35 = temit_put32le(c + (_p34 & 0), 140, 335544328) in
  let _p36 = temit_put32le(c + (_p35 & 0), 144, 704644083) in
  let _p37 = temit_put32le(c + (_p36 & 0), 148, 1358956128) in
  let _p38 = temit_put32le(c + (_p37 & 0), 152, (0 - 1744830471)) in
  let _p39 = temit_put32le(c + (_p38 & 0), 156, 704644084) in
  let _p40 = temit_put32le(c + (_p39 & 0), 160, 1358957152) in
  let _p41 = temit_put32le(c + (_p40 & 0), 164, (0 - 1744830474)) in
  let _p42 = temit_put32le(c + (_p41 & 0), 168, 185860096) in
  let _p43 = temit_put32le(c + (_p42 & 0), 172, (0 - 1455336461)) in
  let _p44 = temit_put32le(c + (_p43 & 0), 176, (0 - 1463649283)) in
  let _p45 = temit_put32le(c + (_p44 & 0), 180, (0 - 698416192)) in
  304 + (_p45 & 0);

/// [target emit] temit build wasm32 afib. Params: (buf). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_build_wasm32_afib(buf:int) -> int =
  let _p0 = temit_put32le(buf, 0, 1836278016) in
  let _p1 = temit_put32le(buf + (_p0 & 0), 4, 1) in
  let _p2 = temit_put32le(buf + (_p1 & 0), 8, 1610746881) in
  let _p3 = temit_put32le(buf + (_p2 & 0), 12, 2130804481) in
  let _p4 = temit_put32le(buf + (_p3 & 0), 16, 2139030112) in
  let _p5 = temit_put32le(buf + (_p4 & 0), 20, 50560769) in
  let _p6 = temit_put32le(buf + (_p5 & 0), 24, 83951618) in
  let _p7 = temit_put32le(buf + (_p6 & 0), 28, 16777475) in
  let _p8 = temit_put32le(buf + (_p7 & 0), 32, 50537991) in
  let _p9 = temit_put32le(buf + (_p8 & 0), 36, 40723821) in
  let _p10 = temit_put32le(buf + (_p9 & 0), 40, 1768294144) in
  let _p11 = temit_put32le(buf + (_p10 & 0), 44, 1701994338) in
  let _p12 = temit_put32le(buf + (_p11 & 0), 48, 301989987) in
  let _p13 = temit_put32le(buf + (_p12 & 0), 52, 1852142177) in
  let _p14 = temit_put32le(buf + (_p13 & 0), 56, 1768316769) in
  let _p15 = temit_put32le(buf + (_p14 & 0), 60, 1633643628) in
  let _p16 = temit_put32le(buf + (_p15 & 0), 64, 1935631470) in
  let _p17 = temit_put32le(buf + (_p16 & 0), 68, 16805237) in
  let _p18 = temit_put32le(buf + (_p17 & 0), 72, 469924874) in
  let _p19 = temit_put32le(buf + (_p18 & 0), 76, 1090527232) in
  let _p20 = temit_put32le(buf + (_p19 & 0), 80, 2130988033) in
  let _p21 = temit_put32le(buf + (_p20 & 0), 84, 537198624) in
  let _p22 = temit_put32le(buf + (_p21 & 0), 88, 1795244288) in
  let _p23 = temit_put32le(buf + (_p22 & 0), 92, 2097168) in
  let _p24 = temit_put32le(buf + (_p23 & 0), 96, 275448385) in
  let _p25 = temit_put32le(buf + (_p24 & 0), 100, 185297408) in
  let _p26 = temit_put32le(buf + (_p25 & 0), 104, 2130837853) in
  let _p27 = temit_put32le(buf + (_p26 & 0), 108, 35717185) in
  let _p28 = temit_put32le(buf + (_p27 & 0), 112, 1073954818) in
  let _p29 = temit_put32le(buf + (_p28 & 0), 116, 18874912) in
  let _p30 = temit_put32le(buf + (_p29 & 0), 120, 536939854) in
  let _p31 = temit_put32le(buf + (_p30 & 0), 124, 1090658304) in
  let _p32 = temit_put32le(buf + (_p31 & 0), 128, 543847426) in
  let _p33 = temit_put32le(buf + (_p32 & 0), 132, 905973762) in
  let _p34 = temit_put32le(buf + (_p33 & 0), 136, 35651586) in
  let _p35 = temit_put32le(buf + (_p34 & 0), 140, 560595265) in
  let _p36 = temit_put32le(buf + (_p35 & 0), 144, 184552450) in
  let _p37 = temit_put32le(buf + (_p36 & 0), 148, 553664779) in
  let _p38 = temit_put32le(buf + (_p37 & 0), 152, 553664771) in
  let _p39 = temit_put32le(buf + (_p38 & 0), 156, 54526466) in
  let _p40 = temit_put32le(buf + (_p39 & 0), 160, 537010240) in
  let _p41 = temit_put32le(buf + (_p40 & 0), 164, 17649153) in
  let _p42 = temit_put32le(buf + (_p41 & 0), 168, 2097952) in
  let _p43 = temit_put32le(buf + (_p42 & 0), 172, 37814816) in
  let _p44 = temit_put32le(buf + (_p43 & 0), 176, 36203124) in
  let _p45 = temit_put32le(buf + (_p44 & 0), 180, 52521472) in
  let _p46 = temit_put32le(buf + (_p45 & 0), 184, 21037600) in
  let _p47 = temit_put32le(buf + (_p46 & 0), 188, 201466218) in
  let _p48 = temit_put32le(buf + (_p47 & 0), 192, 537594624) in
  let _p49 = temit_sb(buf + (_p48 & 0), 196, 3) in
  let _p50 = temit_sb(buf + (_p49 & 0), 197, 11) in
  198 + (_p50 & 0);

/// [target emit] temit verify elf64. Params: (buf, exp_machine, exp_filesz). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_verify_elf64(buf:int, exp_machine:int, exp_filesz:int) -> int =
  let m = (temit_u8(buf, 0) == 127 && temit_u8(buf, 1) == 69 &&
           temit_u8(buf, 2) == 76 && temit_u8(buf, 3) == 70 &&
           temit_u8(buf, 4) == 2 && temit_u8(buf, 5) == 1 && temit_u8(buf, 6) == 1) ? 1 : 0 in
  let h = (temit_get16le(buf, 16) == 2 && temit_get16le(buf, 18) == exp_machine &&
           temit_get16le(buf, 52) == 64 && temit_get16le(buf, 54) == 56 &&
           temit_get16le(buf, 56) == 1 && temit_get16le(buf, 58) == 64) ? 1 : 0 in
  let p = (temit_get32le(buf, 64) == 1 && temit_get64le(buf, 112) == 4096 &&
           temit_get64le(buf, 96) == exp_filesz && temit_get64le(buf, 104) == exp_filesz) ? 1 : 0 in
  (m == 1 && h == 1 && p == 1) ? 1 : 0;

/// [target emit] temit write file. Params: (path, buf, n). Returns: int (negative/non-zero signals contract error).
effect(openat,write,fsync,close)
fn temit_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 493) in
  (fd < 0) ? (0 - 1) :
  let nw = sys_write(fd, buf, n) in
  let fs = sys_fsync(fd + (nw & 0)) in
  let cl = sys_close(fd + (fs & 0)) in
  (nw == n && fs == 0 && cl == 0) ? 0 : (0 - 2);

// "<tmp>/gs_emit_sum_" (17 bytes)
/// [target emit] temit put prefix. Params: (p). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_put_prefix(p:int) -> int =
  let _0 = temit_sb(p, 0, 47) in let _1 = temit_sb(p + (_0 & 0), 1, 116) in
  let _2 = temit_sb(p + (_1 & 0), 2, 109) in let _3 = temit_sb(p + (_2 & 0), 3, 112) in
  let _4 = temit_sb(p + (_3 & 0), 4, 47) in let _5 = temit_sb(p + (_4 & 0), 5, 103) in
  let _6 = temit_sb(p + (_5 & 0), 6, 115) in let _7 = temit_sb(p + (_6 & 0), 7, 95) in
  let _8 = temit_sb(p + (_7 & 0), 8, 101) in let _9 = temit_sb(p + (_8 & 0), 9, 109) in
  let _a = temit_sb(p + (_9 & 0), 10, 105) in let _b = temit_sb(p + (_a & 0), 11, 116) in
  let _c = temit_sb(p + (_b & 0), 12, 95) in let _d = temit_sb(p + (_c & 0), 13, 115) in
  let _e = temit_sb(p + (_d & 0), 14, 117) in let _f = temit_sb(p + (_e & 0), 15, 109) in
  let _g = temit_sb(p + (_f & 0), 16, 95) in
  17 + (_g & 0);

/// [target emit] temit path x86. Params: (p, is_hi). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_path_x86(p:int, is_hi:int) -> int =
  let o = temit_put_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 17, 120) in let _1 = temit_sb(p + (_0 & 0), 18, 56) in
  let _2 = temit_sb(p + (_1 & 0), 19, 54) in let _3 = temit_sb(p + (_2 & 0), 20, 95) in
  let _4 = temit_sb(p + (_3 & 0), 21, 54) in let _5 = temit_sb(p + (_4 & 0), 22, 52) in
  let _6 = temit_sb(p + (_5 & 0), 23, 95) in
  let _7 = temit_sb(p + (_6 & 0), 24, is_hi == 1 ? 104 : 108) in
  let _8 = temit_sb(p + (_7 & 0), 25, is_hi == 1 ? 105 : 111) in
  let _9 = temit_sb(p + (_8 & 0), 26, 46) in let _a = temit_sb(p + (_9 & 0), 27, 101) in
  let _b = temit_sb(p + (_a & 0), 28, 108) in let _c = temit_sb(p + (_b & 0), 29, 102) in
  let _z = temit_sb(p + (_c & 0), 30, 0) in
  p + (_z & 0);

/// [target emit] temit path arm. Params: (p, is_hi). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_path_arm(p:int, is_hi:int) -> int =
  let o = temit_put_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 17, 97) in let _1 = temit_sb(p + (_0 & 0), 18, 97) in
  let _2 = temit_sb(p + (_1 & 0), 19, 114) in let _3 = temit_sb(p + (_2 & 0), 20, 99) in
  let _4 = temit_sb(p + (_3 & 0), 21, 104) in let _5 = temit_sb(p + (_4 & 0), 22, 54) in
  let _6 = temit_sb(p + (_5 & 0), 23, 52) in let _7 = temit_sb(p + (_6 & 0), 24, 95) in
  let _8 = temit_sb(p + (_7 & 0), 25, is_hi == 1 ? 104 : 108) in
  let _9 = temit_sb(p + (_8 & 0), 26, is_hi == 1 ? 105 : 111) in
  let _a = temit_sb(p + (_9 & 0), 27, 46) in let _b = temit_sb(p + (_a & 0), 28, 101) in
  let _c = temit_sb(p + (_b & 0), 29, 108) in let _d = temit_sb(p + (_c & 0), 30, 102) in
  let _z = temit_sb(p + (_d & 0), 31, 0) in
  p + (_z & 0);

/// [target emit] temit path wasm. Params: (p). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_path_wasm(p:int) -> int =
  let o = temit_put_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 17, 119) in let _1 = temit_sb(p + (_0 & 0), 18, 97) in
  let _2 = temit_sb(p + (_1 & 0), 19, 115) in let _3 = temit_sb(p + (_2 & 0), 20, 109) in
  let _4 = temit_sb(p + (_3 & 0), 21, 51) in let _5 = temit_sb(p + (_4 & 0), 22, 50) in
  let _6 = temit_sb(p + (_5 & 0), 23, 46) in let _7 = temit_sb(p + (_6 & 0), 24, 119) in
  let _8 = temit_sb(p + (_7 & 0), 25, 97) in let _9 = temit_sb(p + (_8 & 0), 26, 115) in
  let _a = temit_sb(p + (_9 & 0), 27, 109) in
  let _z = temit_sb(p + (_a & 0), 28, 0) in
  p + (_z & 0);

/// [target emit] temit print ok. Params: (out). Returns: int (negative/non-zero signals contract error).
effect(mmap,write)
fn temit_print_ok(out:int) -> int =
  // "K4_TARGET_EMIT=PASS\n" (20 bytes)
  let _0 = temit_sb(out, 0, 75) in let _1 = temit_sb(out + (_0 & 0), 1, 52) in
  let _2 = temit_sb(out + (_1 & 0), 2, 95) in let _3 = temit_sb(out + (_2 & 0), 3, 84) in
  let _4 = temit_sb(out + (_3 & 0), 4, 65) in let _5 = temit_sb(out + (_4 & 0), 5, 82) in
  let _6 = temit_sb(out + (_5 & 0), 6, 71) in let _7 = temit_sb(out + (_6 & 0), 7, 69) in
  let _8 = temit_sb(out + (_7 & 0), 8, 84) in let _9 = temit_sb(out + (_8 & 0), 9, 95) in
  let _a = temit_sb(out + (_9 & 0), 10, 69) in let _b = temit_sb(out + (_a & 0), 11, 77) in
  let _c = temit_sb(out + (_b & 0), 12, 73) in let _d = temit_sb(out + (_c & 0), 13, 84) in
  let _e = temit_sb(out + (_d & 0), 14, 61) in let _f = temit_sb(out + (_e & 0), 15, 80) in
  let _g = temit_sb(out + (_f & 0), 16, 65) in let _h = temit_sb(out + (_g & 0), 17, 83) in
  let _i = temit_sb(out + (_h & 0), 18, 83) in let _j = temit_sb(out + (_i & 0), 19, 10) in
  sys_write(1, out + (_j & 0), 20);

// "<tmp>/gs_emit_afib_" (18 bytes)
/// [target emit] temit put afib prefix. Params: (p). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_put_afib_prefix(p:int) -> int =
  let _0 = temit_sb(p, 0, 47) in let _1 = temit_sb(p + (_0 & 0), 1, 116) in
  let _2 = temit_sb(p + (_1 & 0), 2, 109) in let _3 = temit_sb(p + (_2 & 0), 3, 112) in
  let _4 = temit_sb(p + (_3 & 0), 4, 47) in let _5 = temit_sb(p + (_4 & 0), 5, 103) in
  let _6 = temit_sb(p + (_5 & 0), 6, 115) in let _7 = temit_sb(p + (_6 & 0), 7, 95) in
  let _8 = temit_sb(p + (_7 & 0), 8, 101) in let _9 = temit_sb(p + (_8 & 0), 9, 109) in
  let _a = temit_sb(p + (_9 & 0), 10, 105) in let _b = temit_sb(p + (_a & 0), 11, 116) in
  let _c = temit_sb(p + (_b & 0), 12, 95) in let _d = temit_sb(p + (_c & 0), 13, 97) in
  let _e = temit_sb(p + (_d & 0), 14, 102) in let _f = temit_sb(p + (_e & 0), 15, 105) in
  let _g = temit_sb(p + (_f & 0), 16, 98) in let _h = temit_sb(p + (_g & 0), 17, 95) in
  18 + (_h & 0);

/// [target emit] temit afib path x86. Params: (p, is_hi). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_afib_path_x86(p:int, is_hi:int) -> int =
  let o = temit_put_afib_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 18, 120) in let _1 = temit_sb(p + (_0 & 0), 19, 56) in
  let _2 = temit_sb(p + (_1 & 0), 20, 54) in let _3 = temit_sb(p + (_2 & 0), 21, 95) in
  let _4 = temit_sb(p + (_3 & 0), 22, 54) in let _5 = temit_sb(p + (_4 & 0), 23, 52) in
  let _6 = temit_sb(p + (_5 & 0), 24, 95) in
  let _7 = temit_sb(p + (_6 & 0), 25, is_hi == 1 ? 104 : 108) in
  let _8 = temit_sb(p + (_7 & 0), 26, is_hi == 1 ? 105 : 111) in
  let _9 = temit_sb(p + (_8 & 0), 27, 46) in let _a = temit_sb(p + (_9 & 0), 28, 101) in
  let _b = temit_sb(p + (_a & 0), 29, 108) in let _c = temit_sb(p + (_b & 0), 30, 102) in
  let _z = temit_sb(p + (_c & 0), 31, 0) in
  p + (_z & 0);

/// [target emit] temit afib path arm. Params: (p, is_hi). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_afib_path_arm(p:int, is_hi:int) -> int =
  let o = temit_put_afib_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 18, 97) in let _1 = temit_sb(p + (_0 & 0), 19, 97) in
  let _2 = temit_sb(p + (_1 & 0), 20, 114) in let _3 = temit_sb(p + (_2 & 0), 21, 99) in
  let _4 = temit_sb(p + (_3 & 0), 22, 104) in let _5 = temit_sb(p + (_4 & 0), 23, 54) in
  let _6 = temit_sb(p + (_5 & 0), 24, 52) in let _7 = temit_sb(p + (_6 & 0), 25, 95) in
  let _8 = temit_sb(p + (_7 & 0), 26, is_hi == 1 ? 104 : 108) in
  let _9 = temit_sb(p + (_8 & 0), 27, is_hi == 1 ? 105 : 111) in
  let _a = temit_sb(p + (_9 & 0), 28, 46) in let _b = temit_sb(p + (_a & 0), 29, 101) in
  let _c = temit_sb(p + (_b & 0), 30, 108) in let _d = temit_sb(p + (_c & 0), 31, 102) in
  let _z = temit_sb(p + (_d & 0), 32, 0) in
  p + (_z & 0);

/// [target emit] temit afib path wasm. Params: (p). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_afib_path_wasm(p:int) -> int =
  let o = temit_put_afib_prefix(p) in
  let _0 = temit_sb(p + (o & 0), 18, 119) in let _1 = temit_sb(p + (_0 & 0), 19, 97) in
  let _2 = temit_sb(p + (_1 & 0), 20, 115) in let _3 = temit_sb(p + (_2 & 0), 21, 109) in
  let _4 = temit_sb(p + (_3 & 0), 22, 51) in let _5 = temit_sb(p + (_4 & 0), 23, 50) in
  let _6 = temit_sb(p + (_5 & 0), 24, 46) in let _7 = temit_sb(p + (_6 & 0), 25, 119) in
  let _8 = temit_sb(p + (_7 & 0), 26, 97) in let _9 = temit_sb(p + (_8 & 0), 27, 115) in
  let _a = temit_sb(p + (_9 & 0), 28, 109) in
  let _z = temit_sb(p + (_a & 0), 29, 0) in
  p + (_z & 0);

/// [target emit] temit w32 stack depth ok. Params: (d, cap). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn temit_w32_stack_depth_ok(d:int, cap:int) -> int = ((d >= 0) && (d < cap)) ? 1 : 0;
/// [target emit] temit w32 call. Params: (b, off, f). Returns: int (negative/non-zero signals contract error).
fn temit_w32_call(b:int, off:int, f:int) -> int = let _0 = temit_sb(b, off, 16) in temit_sb(b + (_0 & 0), off + 1, f);
/// [target emit] temit w32 call indirect. Params: (b, off, t, tbl). Returns: int (negative/non-zero signals contract error).
fn temit_w32_call_indirect(b:int, off:int, t:int, tbl:int) -> int =
  let _0 = temit_sb(b, off, 17) in let _1 = temit_sb(b + (_0 & 0), off + 1, t) in temit_sb(b + (_1 & 0), off + 2, tbl);
/// [target emit] temit w32 if. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_if(b:int, off:int) -> int = let _0 = temit_sb(b, off, 4) in temit_sb(b + (_0 & 0), off + 1, 64);
/// [target emit] temit w32 else. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_else(b:int, off:int) -> int = temit_sb(b, off, 5);
/// [target emit] temit w32 local get. Params: (b, off, i). Returns: int (negative/non-zero signals contract error).
fn temit_w32_local_get(b:int, off:int, i:int) -> int = let _0 = temit_sb(b, off, 32) in temit_sb(b + (_0 & 0), off + 1, i);
/// [target emit] temit w32 local set. Params: (b, off, i). Returns: int (negative/non-zero signals contract error).
fn temit_w32_local_set(b:int, off:int, i:int) -> int = let _0 = temit_sb(b, off, 33) in temit_sb(b + (_0 & 0), off + 1, i);
/// [target emit] temit w32 i32 eq. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_eq(b:int, off:int) -> int = temit_sb(b, off, 70);
/// [target emit] temit w32 i32 lt s. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_lt_s(b:int, off:int) -> int = temit_sb(b, off, 72);
/// [target emit] temit w32 i32 ge s. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_ge_s(b:int, off:int) -> int = temit_sb(b, off, 78);
/// [target emit] temit w32 block. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_block(b:int, off:int) -> int = temit_sb(b, off, 2);
/// [target emit] temit w32 loop. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_loop(b:int, off:int) -> int = temit_sb(b, off, 3);
/// [target emit] temit w32 br if. Params: (b, off, d). Returns: int (negative/non-zero signals contract error).
fn temit_w32_br_if(b:int, off:int, d:int) -> int = let _0 = temit_sb(b, off, 13) in temit_sb(b + (_0 & 0), off + 1, d);
/// [target emit] temit w32 end. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_end(b:int, off:int) -> int = temit_sb(b, off, 11);
/// [target emit] temit w32 i32 div s. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_div_s(b:int, off:int) -> int = temit_sb(b, off, 109);
/// [target emit] temit w32 i32 rem s. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_rem_s(b:int, off:int) -> int = temit_sb(b, off, 111);
/// [target emit] temit w32 i32 and. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_and(b:int, off:int) -> int = temit_sb(b, off, 113);
/// [target emit] temit w32 i32 or. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_or(b:int, off:int) -> int = temit_sb(b, off, 114);
/// [target emit] temit w32 i32 xor. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_xor(b:int, off:int) -> int = temit_sb(b, off, 115);
/// [target emit] temit w32 i32 shl. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_shl(b:int, off:int) -> int = temit_sb(b, off, 116);
/// [target emit] temit w32 i32 shr u. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_shr_u(b:int, off:int) -> int = temit_sb(b, off, 118);
/// [target emit] temit w32 i32 sub. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_sub(b:int, off:int) -> int = temit_sb(b, off, 107);
/// [target emit] temit w32 i32 mul. Params: (b, off). Returns: int (negative/non-zero signals contract error).
fn temit_w32_i32_mul(b:int, off:int) -> int = temit_sb(b, off, 108);

/// [target emit] temit build w32 mf call. Params: (b). Returns: int (negative/non-zero signals contract error).
fn temit_build_w32_mf_call(b:int) -> int =
  let _b0 = temit_sb(b, 0, 0) in
  let _b1 = temit_sb(b + (_b0 & 0), 1, 97) in
  let _b2 = temit_sb(b + (_b1 & 0), 2, 115) in
  let _b3 = temit_sb(b + (_b2 & 0), 3, 109) in
  let _b4 = temit_sb(b + (_b3 & 0), 4, 1) in
  let _b5 = temit_sb(b + (_b4 & 0), 5, 0) in
  let _b6 = temit_sb(b + (_b5 & 0), 6, 0) in
  let _b7 = temit_sb(b + (_b6 & 0), 7, 0) in
  let _b8 = temit_sb(b + (_b7 & 0), 8, 1) in
  let _b9 = temit_sb(b + (_b8 & 0), 9, 10) in
  let _b10 = temit_sb(b + (_b9 & 0), 10, 2) in
  let _b11 = temit_sb(b + (_b10 & 0), 11, 96) in
  let _b12 = temit_sb(b + (_b11 & 0), 12, 1) in
  let _b13 = temit_sb(b + (_b12 & 0), 13, 127) in
  let _b14 = temit_sb(b + (_b13 & 0), 14, 1) in
  let _b15 = temit_sb(b + (_b14 & 0), 15, 127) in
  let _b16 = temit_sb(b + (_b15 & 0), 16, 96) in
  let _b17 = temit_sb(b + (_b16 & 0), 17, 0) in
  let _b18 = temit_sb(b + (_b17 & 0), 18, 1) in
  let _b19 = temit_sb(b + (_b18 & 0), 19, 127) in
  let _b20 = temit_sb(b + (_b19 & 0), 20, 3) in
  let _b21 = temit_sb(b + (_b20 & 0), 21, 3) in
  let _b22 = temit_sb(b + (_b21 & 0), 22, 2) in
  let _b23 = temit_sb(b + (_b22 & 0), 23, 0) in
  let _b24 = temit_sb(b + (_b23 & 0), 24, 1) in
  let _b25 = temit_sb(b + (_b24 & 0), 25, 7) in
  let _b26 = temit_sb(b + (_b25 & 0), 26, 8) in
  let _b27 = temit_sb(b + (_b26 & 0), 27, 1) in
  let _b28 = temit_sb(b + (_b27 & 0), 28, 4) in
  let _b29 = temit_sb(b + (_b28 & 0), 29, 109) in
  let _b30 = temit_sb(b + (_b29 & 0), 30, 97) in
  let _b31 = temit_sb(b + (_b30 & 0), 31, 105) in
  let _b32 = temit_sb(b + (_b31 & 0), 32, 110) in
  let _b33 = temit_sb(b + (_b32 & 0), 33, 0) in
  let _b34 = temit_sb(b + (_b33 & 0), 34, 1) in
  let _b35 = temit_sb(b + (_b34 & 0), 35, 10) in
  let _b36 = temit_sb(b + (_b35 & 0), 36, 21) in
  let _b37 = temit_sb(b + (_b36 & 0), 37, 2) in
  let _b38 = temit_sb(b + (_b37 & 0), 38, 10) in
  let _b39 = temit_sb(b + (_b38 & 0), 39, 0) in
  let _b40 = temit_sb(b + (_b39 & 0), 40, 32) in
  let _b41 = temit_sb(b + (_b40 & 0), 41, 0) in
  let _b42 = temit_sb(b + (_b41 & 0), 42, 32) in
  let _b43 = temit_sb(b + (_b42 & 0), 43, 0) in
  let _b44 = temit_sb(b + (_b43 & 0), 44, 106) in
  let _b45 = temit_sb(b + (_b44 & 0), 45, 65) in
  let _b46 = temit_sb(b + (_b45 & 0), 46, 1) in
  let _b47 = temit_sb(b + (_b46 & 0), 47, 106) in
  let _b48 = temit_sb(b + (_b47 & 0), 48, 11) in
  let _b49 = temit_sb(b + (_b48 & 0), 49, 8) in
  let _b50 = temit_sb(b + (_b49 & 0), 50, 0) in
  let _b51 = temit_sb(b + (_b50 & 0), 51, 65) in
  let _b52 = temit_sb(b + (_b51 & 0), 52, 10) in
  let _b53 = temit_sb(b + (_b52 & 0), 53, 16) in
  let _b54 = temit_sb(b + (_b53 & 0), 54, 0) in
  let _b55 = temit_sb(b + (_b54 & 0), 55, 16) in
  let _b56 = temit_sb(b + (_b55 & 0), 56, 0) in
  let _b57 = temit_sb(b + (_b56 & 0), 57, 11) in
  58 + (_b57 & 0);

effect(mmap,openat,write,fsync,close,exit_group)

/// [target emit] a64 sys write nr. Params: (none). Returns: int (negative/non-zero signals contract error).
fn a64_sys_write_nr() -> int = 64;
/// [target emit] a64 sys exit group nr. Params: (none). Returns: int (negative/non-zero signals contract error).
fn a64_sys_exit_group_nr() -> int = 94;
/// [target emit] a64 svc insn. Params: (none). Returns: int (negative/non-zero signals contract error).
fn a64_svc_insn() -> int = 3556769793;
/// [target emit] a64 write bounds ok. Params: (nr, fd, n, cap). Returns: int (negative/non-zero signals contract error).
fn a64_write_bounds_ok(nr:int, fd:int, n:int, cap:int) -> int =
  ((nr == 64) && (fd == 1 || fd == 2) && (n >= 0) && (n <= cap)) ? 1 : 0;
/// [target emit] wasm mvp op class. Params: (op). Returns: int (negative/non-zero signals contract error).
fn wasm_mvp_op_class(op:int) -> int =
  (op == 65) ? 1 : (op == 32 || op == 33) ? 2 :
  (op == 106 || op == 107 || op == 108) ? 3 :
  (op == 40 || op == 54) ? 4 : (op == 3 || op == 13) ? 5 : 0;
/// [target emit] wasm linmem bounds ok. Params: (a, w, m). Returns: int (negative/non-zero signals contract error).
fn wasm_linmem_bounds_ok(a:int, w:int, m:int) -> int =
  ((a >= 0) && (w > 0) && (a <= m) && (w <= (m - a))) ? 1 : 0;

/// [target emit] x86_64 f64 add+trunc+ret (addsd xmm0,xmm1; cvttsd2si eax,xmm0; ret). Params: (buf, off). Returns: int (9 bytes).
effect(mmap)
fn temit_x86_f64_add_ret(buf:int, off:int) -> int =
  let _a = temit_put32le(buf, off, 3243773938) in
  let _b = temit_put32le(buf + (_a & 0), off + 4, 3224113138) in
  let _c = temit_sb(buf + (_b & 0), off + 8, 195) in 9;
/// [target emit] aarch64 f64 add+trunc+ret (fadd d0,d0,d1; fcvtzs w0,d0; ret). Params: (buf, off). Returns: int (12 bytes).
effect(mmap)
fn temit_a64_f64_add_ret(buf:int, off:int) -> int =
  let _a = temit_put32le(buf, off, 509683712) in
  let _b = temit_put32le(buf + (_a & 0), off + 4, 511180800) in
  let _c = temit_put32le(buf + (_b & 0), off + 8, 3596551104) in 12;
/// [target emit] wasm32 f64.const (0x44) + 8-byte IEEE-754 LE payload. Params: (buf, off, lo, hi). Returns: int (9 bytes).
effect(mmap)
fn temit_w32_f64_const(buf:int, off:int, lo:int, hi:int) -> int =
  let _o = temit_sb(buf, off, 68) in
  let _l = temit_put32le(buf + (_o & 0), off + 1, lo) in
  let _h = temit_put32le(buf + (_l & 0), off + 5, hi) in 9;
/// [target emit] wasm32 f64.add (0xA0). Params: (buf, off). Returns: int (1 byte).
effect(mmap)
fn temit_w32_f64_add(buf:int, off:int) -> int =
  let _o = temit_sb(buf, off, 160) in 1;
/// [target emit] wasm32 i32.trunc_f64_s (0xAA). Params: (buf, off). Returns: int (1 byte).
effect(mmap)
fn temit_w32_f64_trunc_i32_s(buf:int, off:int) -> int =
  let _o = temit_sb(buf, off, 170) in 1;
/// [target emit] f64 3-backend regression guard. Params: (buf). Returns: int (0=PASS, >0=exit code).
effect(mmap)
fn temit_check_f64_3way(buf:int) -> int =
  let lx = temit_x86_f64_add_ret(buf, 0) in
  let la = temit_a64_f64_add_ret(buf, 32) in
  let lc = temit_w32_f64_const(buf, 64, 0, 1073217536) in
  let ld = temit_w32_f64_add(buf, 73) in
  let lt = temit_w32_f64_trunc_i32_s(buf, 74) in
  (lx != 9 || temit_u8(buf, 0) != 242 || temit_u8(buf, 2) != 88 || temit_u8(buf, 6) != 44 || temit_u8(buf, 8) != 195) ? 62 :
  (la != 12 || temit_get32le(buf, 32) != 509683712 || temit_get32le(buf, 36) != 511180800 || temit_get32le(buf, 40) != 3596551104) ? 63 :
  (lc != 9 || ld != 1 || lt != 1 || temit_u8(buf, 64) != 68 || temit_get32le(buf, 69) != 1073217536 || temit_u8(buf, 73) != 160 || temit_u8(buf, 74) != 170) ? 64 : 0;

/// [target emit] main. Params: (argc). Returns: int (negative/non-zero signals contract error).
effect(mmap, openat, write, fsync, close, exit_group) fn main(argc:int) -> int =
  let _a = argc & 0 in
  let mem = sys_mmap_rw(16384) in
  (mem <= 0) ? sys_exit(11) :
  let xh = mem + (_a & 0) in
  let xl = mem + 512 in
  let ah = mem + 1024 in
  let al = mem + 1536 in
  let ww = mem + 2048 in
  let lxh = temit_build_x86_64_sum(xh, 15) in
  let lxl = temit_build_x86_64_sum(xl + (lxh & 0), 10) in
  let lah = temit_build_aarch64_sum(ah + (lxl & 0), 15) in
  let lal = temit_build_aarch64_sum(al + (lah & 0), 10) in
  let lw = temit_build_wasm32_sum(ww + (lal & 0)) in
  (lxh != 162 || lxl != 162 || temit_verify_elf64(xh + (lw & 0), 62, 162) != 1 || temit_verify_elf64(xl, 62, 162) != 1) ? sys_exit(21) :
  (lah != 184 || lal != 184 || temit_verify_elf64(ah, 183, 184) != 1 || temit_verify_elf64(al, 183, 184) != 1) ? sys_exit(22) :
  (lw != 79 || temit_u8(ww, 0) != 0 || temit_u8(ww, 1) != 97 ||
   temit_u8(ww, 2) != 115 || temit_u8(ww, 3) != 109 || temit_get32le(ww, 4) != 1) ? sys_exit(23) :
  let _bad = temit_put32le(mem + 3072, 64, 3) in
  (temit_verify_elf64(mem + 3072 + (_bad & 0), 62, 162) != 0) ? sys_exit(25) :
  let pxh = temit_path_x86(mem + 3584, 1) in
  let pxl = temit_path_x86(mem + 3712, 0) in
  let pah = temit_path_arm(mem + 3840, 1) in
  let pal = temit_path_arm(mem + 3968, 0) in
  let pw = temit_path_wasm(mem + 4096) in
  (temit_write_file(pxh, xh, lxh) != 0) ? sys_exit(26) :
  (temit_write_file(pxl, xl, lxl) != 0) ? sys_exit(27) :
  (temit_write_file(pah, ah, lah) != 0) ? sys_exit(28) :
  (temit_write_file(pal, al, lal) != 0) ? sys_exit(29) :
  (temit_write_file(pw, ww, lw) != 0) ? sys_exit(30) :
  // Multi-function recursive + arena/slice-backed artifacts
  let fxh = mem + 8192 in
  let fxl = mem + 8704 in
  let fah = mem + 9216 in
  let fal = mem + 9728 in
  let fww = mem + 10240 in
  let lfxh = temit_build_x86_64_afib(fxh, 10) in
  let lfxl = temit_build_x86_64_afib(fxl + (lfxh & 0), 8) in
  let lfah = temit_build_aarch64_afib(fah + (lfxl & 0), 10) in
  let lfal = temit_build_aarch64_afib(fal + (lfah & 0), 8) in
  let lfw = temit_build_wasm32_afib(fww + (lfal & 0)) in
  (lfxh != 256 || lfxl != 256 || temit_verify_elf64(fxh + (lfw & 0), 62, 256) != 1 || temit_verify_elf64(fxl, 62, 256) != 1) ? sys_exit(41) :
  (lfah != 304 || lfal != 304 || temit_verify_elf64(fah, 183, 304) != 1 || temit_verify_elf64(fal, 183, 304) != 1) ? sys_exit(42) :
  (lfw != 198 || temit_u8(fww, 0) != 0 || temit_u8(fww, 1) != 97 ||
   temit_u8(fww, 2) != 115 || temit_u8(fww, 3) != 109 || temit_get32le(fww, 4) != 1) ? sys_exit(43) :
  let qxh = temit_afib_path_x86(mem + 11264, 1) in
  let qxl = temit_afib_path_x86(mem + 11392, 0) in
  let qah = temit_afib_path_arm(mem + 11520, 1) in
  let qal = temit_afib_path_arm(mem + 11648, 0) in
  let qw = temit_afib_path_wasm(mem + 11776) in
  (temit_write_file(qxh, fxh, lfxh) != 0) ? sys_exit(46) :
  (temit_write_file(qxl, fxl, lfxl) != 0) ? sys_exit(47) :
  (temit_write_file(qah, fah, lfah) != 0) ? sys_exit(48) :
  (temit_write_file(qal, fal, lfal) != 0) ? sys_exit(49) :
  (temit_write_file(qw, fww, lfw) != 0) ? sys_exit(50) :
  (a64_sys_write_nr() != 64 || a64_sys_exit_group_nr() != 94 || a64_svc_insn() != 3556769793) ? sys_exit(51) :
  (a64_write_bounds_ok(64, 1, 6, 64) != 1 || a64_write_bounds_ok(64, 1, 65, 64) != 0 || a64_write_bounds_ok(63, 1, 6, 64) != 0) ? sys_exit(52) :
  (wasm_mvp_op_class(65) != 1 || wasm_mvp_op_class(32) != 2 || wasm_mvp_op_class(106) != 3 || wasm_mvp_op_class(40) != 4 || wasm_mvp_op_class(13) != 5 || wasm_mvp_op_class(255) != 0) ? sys_exit(53) :
  (wasm_linmem_bounds_ok(0, 4, 65536) != 1 || wasm_linmem_bounds_ok(65533, 4, 65536) != 0 || wasm_linmem_bounds_ok(-1, 4, 65536) != 0) ? sys_exit(54) :
  let wmf = mem + 13312 in
  let lwmf = temit_build_w32_mf_call(wmf) in
  (lwmf != 58 || temit_u8(wmf, 0) != 0 || temit_u8(wmf, 1) != 97 ||
   temit_u8(wmf, 2) != 115 || temit_u8(wmf, 3) != 109 || temit_get32le(wmf, 4) != 1 ||
   temit_u8(wmf, 53) != 16 || temit_u8(wmf, 55) != 16) ? sys_exit(55) :
  let _ws = temit_w32_i32_sub(wmf, 64) in
  let _wm = temit_w32_i32_mul(wmf + (_ws & 0), 65) in
  (temit_u8(wmf + (_wm & 0), 64) != 107 || temit_u8(wmf, 65) != 108 ||
   wasm_mvp_op_class(107) != 3 || wasm_mvp_op_class(108) != 3) ? sys_exit(56) :
  let _wd = temit_w32_i32_div_s(wmf, 66) in
  let _wrm = temit_w32_i32_rem_s(wmf + (_wd & 0), 67) in
  let _wa = temit_w32_i32_and(wmf + (_wrm & 0), 68) in
  let _wo = temit_w32_i32_or(wmf + (_wa & 0), 69) in
  let _wx = temit_w32_i32_xor(wmf + (_wo & 0), 70) in
  let _wsl = temit_w32_i32_shl(wmf + (_wx & 0), 71) in
  let _wsr = temit_w32_i32_shr_u(wmf + (_wsl & 0), 72) in
  (temit_u8(wmf + (_wsr & 0), 66) != 109 || temit_u8(wmf, 67) != 111 ||
   temit_u8(wmf, 68) != 113 || temit_u8(wmf, 69) != 114 ||
   temit_u8(wmf, 70) != 115 || temit_u8(wmf, 71) != 116 ||
   temit_u8(wmf, 72) != 118) ? sys_exit(57) :
  let _cb = temit_w32_block(wmf, 73) in
  let _cl = temit_w32_loop(wmf + (_cb & 0), 74) in
  let _ci = temit_w32_br_if(wmf + (_cl & 0), 75, 0) in
  let _ce = temit_w32_end(wmf + (_ci & 0), 77) in
  (temit_u8(wmf + (_ce & 0), 73) != 2 || temit_u8(wmf, 74) != 3 ||
   temit_u8(wmf, 75) != 13 || temit_u8(wmf, 76) != 0 ||
   temit_u8(wmf, 77) != 11) ? sys_exit(58) :
  let _if0 = temit_w32_if(wmf, 80) in
  let _el0 = temit_w32_else(wmf + (_if0 & 0), 82) in
  let _lg0 = temit_w32_local_get(wmf + (_el0 & 0), 83, 0) in
  let _ls0 = temit_w32_local_set(wmf + (_lg0 & 0), 85, 1) in
  let _eq0 = temit_w32_i32_eq(wmf + (_ls0 & 0), 87) in
  let _lt0 = temit_w32_i32_lt_s(wmf + (_eq0 & 0), 88) in
  let _ge0 = temit_w32_i32_ge_s(wmf + (_lt0 & 0), 89) in
  (temit_u8(wmf + (_ge0 & 0), 80) != 4 || temit_u8(wmf, 81) != 64 ||
   temit_u8(wmf, 82) != 5 || temit_u8(wmf, 83) != 32 || temit_u8(wmf, 85) != 33 ||
   temit_u8(wmf, 87) != 70 || temit_u8(wmf, 88) != 72 || temit_u8(wmf, 89) != 78) ? sys_exit(59) :
  let _c0 = temit_w32_call(wmf, 90, 1) in
  let _ci0 = temit_w32_call_indirect(wmf + (_c0 & 0), 92, 0, 0) in
  (temit_u8(wmf + (_ci0 & 0), 90) != 16 || temit_u8(wmf, 91) != 1 ||
   temit_u8(wmf, 92) != 17 || temit_u8(wmf, 93) != 0 || temit_u8(wmf, 94) != 0) ? sys_exit(60) :
  (temit_w32_stack_depth_ok(0, 8) != 1 || temit_w32_stack_depth_ok(7, 8) != 1 || temit_w32_stack_depth_ok(8, 8) != 0) ? sys_exit(61) :
  let _f64rc = temit_check_f64_3way(mem + 14336) in
  (_f64rc != 0) ? sys_exit(_f64rc) :
  let _wr = temit_print_ok(mem + 12288) in
  sys_exit((_wr == 20) ? 0 : 31);
