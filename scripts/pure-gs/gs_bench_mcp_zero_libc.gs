import "std/slice.gs"
import "std/arena.gs"


// Migrated onto std/kit (--dep std/arena.gs: k_get_u32_le, k_put_u32_le, k_get_u64_le, k_put_u64_le)
/// Loop step helper accumulating cpy state.
effect(mmap) fn cpy_step(acc:int, i:int, st:int) -> int =
  let src = k_get_u64_le(st, 0) in
  let dst = k_get_u64_le(st, 8) in
  let w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + w * 0 + 1;

/// Perform mem cpy (effect: mmap).
effect(mmap) fn mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  n <= 0 ? 0 :
  let u = k_put_u64_le(tmp, 0, src) + k_put_u64_le(tmp, 8, dst) in
  iterate(cpy_step, n + u * 0, 0, tmp);

/// Loop step helper accumulating eq state.
effect(mmap) fn eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let a = k_get_u64_le(st, 0) in
  let b = k_get_u64_le(st, 8) in
  buf_byte(a, i) == buf_byte(b, i) ? 1 : 0;

/// Perform mem eq (effect: mmap).
effect(mmap) fn mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  let u = k_put_u64_le(tmp, 0, a) + k_put_u64_le(tmp, 8, b) in
  iterate(eq_step, n + u * 0, 1, tmp);

/// Loop step helper accumulating find sub state.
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

/// Find sub from the input buffer or path.
effect(mmap) fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = k_put_u64_le(st, 0, hay) + k_put_u64_le(st, 8, hlen) + k_put_u64_le(st, 16, ndl) + k_put_u64_le(st, 24, nlen) + k_put_u64_le(st, 32, 0) + k_put_u64_le(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(find_sub_step, max_it + u * 0, 0 - 1, st);

/// Loop step helper accumulating count sub state.
effect(mmap) fn count_sub_step(acc:int, i:int, st:int) -> int =
  let done = k_get_u64_le(st, 48) in
  done != 0 ? acc :
  let hay = k_get_u64_le(st, 0) in
  let hlen = k_get_u64_le(st, 8) in
  let ndl = k_get_u64_le(st, 16) in
  let nlen = k_get_u64_le(st, 24) in
  let cur = k_get_u64_le(st, 56) in
  cur + nlen > hlen ? (let u = k_put_u64_le(st, 48, 1) in acc + u * 0) :
  let p = find_sub(hay + cur, hlen - cur, ndl, nlen, st) in
  p < 0 ? (let u = k_put_u64_le(st, 48, 1) in acc + u * 0) :
  let u = k_put_u64_le(st, 56, cur + p + nlen) in
  acc + 1 + u * 0;

/// Perform count sub (effect: mmap).
effect(mmap) fn count_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  let u0 = k_put_u64_le(st, 48, 0) + k_put_u64_le(st, 56, 0) + k_put_u64_le(st, 0, hay) + k_put_u64_le(st, 8, hlen) + k_put_u64_le(st, 16, ndl) + k_put_u64_le(st, 24, nlen) in
  iterate(count_sub_step, 32 + u0 * 0, 0, st);

/// Loop step helper accumulating fmt digits state.
effect(mmap) fn fmt_digits_step(acc:int, i:int, st:int) -> int =
  let v = k_get_u64_le(st, 16) in
  v == 0 ? acc :
  let d = v % 10 in
  let w = buf_set_byte(st, 32 + (acc & 31), 48 + d) in
  let u = k_put_u64_le(st, 16, v / 10) in
  (acc + 1) + (w + u) * 0;

/// Loop step helper accumulating rev digits state.
effect(mmap) fn rev_digits_step(acc:int, i:int, st:int) -> int =
  let cnt = k_get_u64_le(st, 24) in
  let c = buf_byte(st, 32 + (cnt - 1 - i)) in
  let w = buf_set_byte(st, 64 + i, c) in
  acc + w * 0 + 1;

/// Emit u64 into the target buffer or fd.
effect(fs_rw, mmap) fn emit_u64(fd:int, st:int, sz:int) -> int =
  sz == 0 ? (
    let w0 = buf_set_byte(st, 64, 48) in
    let r = sys_write(fd, st + 64, 1 + w0 * 0) in
    0 + r * 0
  ) :
  let u0 = k_put_u64_le(st, 16, sz) in
  let cnt = iterate(fmt_digits_step, 24 + u0 * 0, 0, st) in
  let u1 = k_put_u64_le(st, 24, cnt) in
  let u2 = iterate(rev_digits_step, cnt + u1 * 0, 0, st) in
  let r = sys_write(fd, st + u2 * 0 + 64, cnt) in
  0 + r * 0;

/// Thin write syscall wrapper for emit cstr (fd, s).
effect(fs_rw) fn emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 4096) in
  sys_write(fd, s, n);

/// Loop step helper accumulating read all state.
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

/// Read all fd from the input buffer or path.
effect(mmap) fn read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = k_put_u64_le(st, 0, 0) + k_put_u64_le(st, 8, fd) + k_put_u64_le(st, 16, dst) + k_put_u64_le(st, 24, cap) in
  iterate(read_all_step, 256 + u * 0, 0, st);

/// Read file from the input buffer or path.
effect(fs_ro, mmap) fn read_file(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = read_all_fd(fd, dst, cap, st) in
  let c = sys_close(fd + n * 0) in
  n + c * 0;

/// Write file into the target buffer or fd.
effect(fs_ro, fs_rw) fn write_file(path:int, src:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let w = len > 0 ? sys_write(fd, src, len) : 0 in
  let c = sys_close(fd + w * 0) in
  w + c * 0;

/// Run ctx and return status code.
effect(proc, fs_ro, fs_rw, mmap) fn run_ctx(ctx:int) -> int =
  let st = k_get_u64_le(ctx, 8) in
  let pfd = k_get_u64_le(ctx, 16) in
  let wstat = k_get_u64_le(ctx, 24) in
  let argv = k_get_u64_le(ctx, 32) in
  let envp0 = k_get_u64_le(ctx, 88) in
  let envp = envp0 != 0 ? envp0 : k_get_u64_le(ctx, 40) in
  let out_b = k_get_u64_le(ctx, 48) in
  let out_cap = k_get_u64_le(ctx, 56) in
  let in_b = k_get_u64_le(ctx, 64) in
  let in_len = k_get_u64_le(ctx, 72) in
  let cwd_opt = k_get_u64_le(ctx, 80) in
  let argv0 = k_get_u64_le(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let r1 = in_len > 0 ? sys_pipe2(pfd + r0 * 0 + 8, 0) : (0 + r0 * 0) in
  let pr = k_get_u32_le(pfd + (r0 + r1) * 0, 0) in
  let pw = k_get_u32_le(pfd + (r0 + r1) * 0, 4) in
  let ir = in_len > 0 ? k_get_u32_le(pfd + (r0 + r1) * 0, 8) : (0 - 1) in
  let iw = in_len > 0 ? k_get_u32_le(pfd + (r0 + r1) * 0, 12) : (0 - 1) in
  let pid = sys_fork() + (pr + pw + ir + iw) * 0 in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let ch = cwd_opt != 0 ? sys_chdir(cwd_opt + c0 * 0) : (0 + c0 * 0) in
    let d1 = sys_dup2(pw + ch * 0, 1) in
    let d2 = sys_dup2(pw + d1 * 0, 2) in
    let c1 = sys_close(pw + d2 * 0) in
    let c2 = in_len > 0 ? sys_close(iw + c1 * 0) : (0 + c1 * 0) in
    let d0 = in_len > 0 ? sys_dup2(ir + c2 * 0, 0) : (0 + c2 * 0) in
    let c3 = in_len > 0 ? sys_close(ir + d0 * 0) : (0 + d0 * 0) in
    let ex = sys_execve(argv0 + c3 * 0, argv, envp) in
    sys_exit(127 + ex * 0)
  ) : (
    let c1 = sys_close(pw) in
    let c2 = in_len > 0 ? sys_close(ir + c1 * 0) : (0 + c1 * 0) in
    let w_in = in_len > 0 ? sys_write(iw + c2 * 0, in_b, in_len) : (0 + c2 * 0) in
    let c3 = in_len > 0 ? sys_close(iw + w_in * 0) : (0 + w_in * 0) in
    let n = read_all_fd(pr + c3 * 0, out_b, out_cap, st) in
    let c0 = sys_close(pr + n * 0) in
    let wp = sys_wait4(pid + c0 * 0, wstat, 0, 0) in
    let raw_st = k_get_u32_le(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = k_put_u64_le(ctx, 96, n) + k_put_u64_le(ctx, 104, rc) in
    rc + u * 0
  );

/// Perform fail msg (effect: fs_rw).
effect(fs_rw) fn fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

/// Predicate checking whether tok holds.
effect(mmap) fn has_tok(ctx:int, tok:int, tlen:int) -> int =
  find_sub(k_get_u64_le(ctx, 48), k_get_u64_le(ctx, 96), tok, tlen, k_get_u64_le(ctx, 8) + 64);
/// Stores byte value v at offset off inside static benchmark pool buffer p.
fn w21_0ad3d6_set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
/// Initializes embedded script pool byte chunk 0 inside buffer p.
fn w21_0ad3d6_init_c_0(p:int) -> int = buf_set_u64(p, 0, 8030604434708001583) + buf_set_u64(p, 8, 8315667409883325802) + buf_set_u64(p, 16, 8299853073743831853) + buf_set_u64(p, 24, 7307775882661164658);
/// Initializes embedded script pool byte chunk 1 inside buffer p.
fn w21_0ad3d6_init_c_1(p:int) -> int = buf_set_u64(p, 32, 7146495070721766499) + buf_set_u64(p, 40, 7310589493174953071) + buf_set_u64(p, 48, 3417791665935577703) + buf_set_u64(p, 56, 7867055683335905646);
/// Initializes embedded script pool byte chunk 2 inside buffer p.
fn w21_0ad3d6_init_c_2(p:int) -> int = buf_set_u64(p, 64, 3273961234288701539) + buf_set_u64(p, 72, 3275074807257000300) + buf_set_u64(p, 80, 7594322909685900141) + buf_set_u64(p, 88, 7143272398868262511);
/// Initializes embedded script pool byte chunk 3 inside buffer p.
fn w21_0ad3d6_init_c_3(p:int) -> int = buf_set_u64(p, 96, 3617284653417063535) + buf_set_u64(p, 104, 8316497573572653110) + buf_set_u64(p, 112, 2466321556422422127) + buf_set_u64(p, 120, 7235351849294900786);
/// Initializes embedded script pool byte chunk 4 inside buffer p.
fn w21_0ad3d6_init_c_4(p:int) -> int = buf_set_u64(p, 128, 8387229874585156130) + buf_set_u64(p, 136, 7955927849807146856) + buf_set_u64(p, 144, 7312272859201107049) + buf_set_u64(p, 152, 7881706585693760546);
/// Initializes embedded script pool byte chunk 5 inside buffer p.
fn w21_0ad3d6_init_c_5(p:int) -> int = buf_set_u64(p, 160, 8866036794324034163) + buf_set_u64(p, 168, 7165352825788262946) + buf_set_u64(p, 176, 3180157261844724258) + buf_set_u64(p, 184, 2462398321531316514);
/// Initializes embedded script pool byte chunk 6 inside buffer p.
fn w21_0ad3d6_init_c_6(p:int) -> int = buf_set_u64(p, 192, 4189021033064588653) + buf_set_u64(p, 200, 7795576389564855330) + buf_set_u64(p, 208, 8863095599230382953) + buf_set_u64(p, 216, 7165352825788262946);
/// Initializes embedded script pool byte chunk 7 inside buffer p.
fn w21_0ad3d6_init_c_7(p:int) -> int = buf_set_u64(p, 224, 3180157261844724258) + buf_set_u64(p, 232, 2462399421042944290) + buf_set_u64(p, 240, 4189021033064588653) + buf_set_u64(p, 248, 7147058043223503906);
/// Initializes embedded script pool byte chunk 8 inside buffer p.
fn w21_0ad3d6_init_c_8(p:int) -> int = buf_set_u64(p, 256, 7021149392022039649) + buf_set_u64(p, 264, 2484643539064807794) + buf_set_u64(p, 272, 7431566254519705966) + buf_set_u64(p, 280, 7306069380556873587);
/// Initializes embedded script pool byte chunk 9 inside buffer p.
fn w21_0ad3d6_init_c_9(p:int) -> int = buf_set_u64(p, 288, 7306085894353614180) + buf_set_u64(p, 296, 8459856186549478008) + buf_set_u64(p, 304, 8879447494584329581) + buf_set_u64(p, 312, 7647810357334736253);
/// Initializes embedded script pool byte chunk 10 inside buffer p.
fn w21_0ad3d6_init_c_10(p:int) -> int = buf_set_u64(p, 320, 4189019938015309683) + buf_set_u64(p, 328, 7575666048539439650) + buf_set_u64(p, 336, 7308535343542313572) + buf_set_u64(p, 344, 8368314976996124788);
/// Initializes embedded script pool byte chunk 11 inside buffer p.
fn w21_0ad3d6_init_c_11(p:int) -> int = buf_set_u64(p, 352, 7809632284288249711) + buf_set_u64(p, 360, 7021781903261573740) + buf_set_u64(p, 368, 7020586781768840045) + buf_set_u64(p, 376, 6877954452626761069);
/// Initializes embedded script pool byte chunk 12 inside buffer p.
fn w21_0ad3d6_init_c_12(p:int) -> int = buf_set_u64(p, 384, 7237124482378392954) + buf_set_u64(p, 392, 8319683848551227237) + buf_set_u64(p, 400, 7887324063362853922) + buf_set_u64(p, 408, 9041884596516712037);
/// Initializes embedded script pool byte chunk 13 inside buffer p.
fn w21_0ad3d6_init_c_13(p:int) -> int = buf_set_u64(p, 416, 8316497573570051453) + buf_set_u64(p, 424, 2466321556422422127) + buf_set_u64(p, 432, 7235351849294900786) + buf_set_u64(p, 440, 8387229874585418274);
/// Initializes embedded script pool byte chunk 14 inside buffer p.
fn w21_0ad3d6_init_c_14(p:int) -> int = buf_set_u64(p, 448, 8031081668588892008) + buf_set_u64(p, 456, 7812726532206718063) + buf_set_u64(p, 464, 7881706585693760546) + buf_set_u64(p, 472, 7881701917250429555);
/// Initializes embedded script pool byte chunk 15 inside buffer p.
fn w21_0ad3d6_init_c_15(p:int) -> int = buf_set_u64(p, 480, 8169375135866430053) + buf_set_u64(p, 488, 7888463076212761973) + buf_set_u64(p, 496, 8241906366016155490) + buf_set_u64(p, 504, 2482455837108172135);
/// Initializes embedded script pool byte chunk 16 inside buffer p.
fn w21_0ad3d6_init_c_16(p:int) -> int = buf_set_u64(p, 512, 2478506369878227770) + buf_set_u64(p, 520, 7020319502637408826) + buf_set_u64(p, 528, 2462380975312496756) + buf_set_u64(p, 536, 4189029829056493939);
/// Initializes embedded script pool byte chunk 17 inside buffer p.
fn w21_0ad3d6_init_c_17(p:int) -> int = buf_set_u64(p, 544, 8314314924414497570) + buf_set_u64(p, 552, 2484579664480009506) + buf_set_u64(p, 560, 2477947856765285226) + buf_set_u64(p, 568, 2462380686593630778);
/// Initializes embedded script pool byte chunk 18 inside buffer p.
fn w21_0ad3d6_init_c_18(p:int) -> int = buf_set_u64(p, 576, 7863896510757495913) + buf_set_u64(p, 584, 2466321560699958373) + buf_set_u64(p, 592, 7017504817160351604) + buf_set_u64(p, 600, 8241992085136370796);
/// Initializes embedded script pool byte chunk 19 inside buffer p.
fn w21_0ad3d6_init_c_19(p:int) -> int = buf_set_u64(p, 608, 7936040982996544865) + buf_set_u64(p, 616, 8315652870043430241) + buf_set_u64(p, 624, 7308609312261040479) + buf_set_u64(p, 632, 8387230137655063662);
/// Initializes embedded script pool byte chunk 20 inside buffer p.
fn w21_0ad3d6_init_c_20(p:int) -> int = buf_set_u64(p, 640, 6999205297363577202) + buf_set_u64(p, 648, 8319395793567311730) + buf_set_u64(p, 656, 7308332182701554210) + buf_set_u64(p, 664, 8101238474430102050);
/// Initializes embedded script pool byte chunk 21 inside buffer p.
fn w21_0ad3d6_init_c_21(p:int) -> int = buf_set_u64(p, 672, 3274224007724098924) + buf_set_u64(p, 680, 7599387201283911529) + buf_set_u64(p, 688, 3345727440347424099) + buf_set_u64(p, 696, 2952727690900327);
/// Initializes embedded script pool byte chunk 22 inside buffer p.
fn w21_0ad3d6_init_c_22(p:int) -> int = buf_set_u64(p, 704, 8102660104549704315) + buf_set_u64(p, 712, 2463519789029139043) + buf_set_u64(p, 720, 3186079180775825964) + buf_set_u64(p, 728, 2478228189380701474);
/// Initializes embedded script pool byte chunk 23 inside buffer p.
fn w21_0ad3d6_init_c_23(p:int) -> int = buf_set_u64(p, 736, 3419195767971390010) + buf_set_u64(p, 744, 8080069207815643491) + buf_set_u64(p, 752, 8879447494466040417) + buf_set_u64(p, 760, 2466321564960910882);
/// Initializes embedded script pool byte chunk 24 inside buffer p.
fn w21_0ad3d6_init_c_24(p:int) -> int = buf_set_u64(p, 768, 8097314218616779623) + buf_set_u64(p, 776, 7521960777602395247) + buf_set_u64(p, 784, 8241906366016086885) + buf_set_u64(p, 792, 2482455837108172135);
/// Initializes embedded script pool byte chunk 25 inside buffer p.
fn w21_0ad3d6_init_c_25(p:int) -> int = buf_set_u64(p, 800, 7379550829145127738) + buf_set_u64(p, 808, 8675377890280633189) + buf_set_u64(p, 816, 7147058013108464993) + buf_set_u64(p, 824, 7310236576681652321);
/// Initializes embedded script pool byte chunk 26 inside buffer p.
fn w21_0ad3d6_init_c_26(p:int) -> int = buf_set_u64(p, 832, 7020319506646529650) + buf_set_u64(p, 840, 7651180855920322926) + buf_set_u64(p, 848, 755898288870158195) + buf_set_u64(p, 856, 8245650509254523648);
/// Initializes embedded script pool byte chunk 27 inside buffer p.
fn w21_0ad3d6_init_c_27(p:int) -> int = buf_set_u64(p, 864, 3471767485334840176) + buf_set_u64(p, 872, 4051588629429103650) + buf_set_u64(p, 880, 7237117975334822444) + buf_set_u64(p, 888, 8317145136326916642);
/// Initializes embedded script pool byte chunk 28 inside buffer p.
fn w21_0ad3d6_init_c_28(p:int) -> int = buf_set_u64(p, 896, 2462380945334952751) + buf_set_u64(p, 904, 4189037517031498096) + buf_set_u64(p, 912, 4189022123868430971) + buf_set_u64(p, 920, 8243123822764713762);
/// Initializes embedded script pool byte chunk 29 inside buffer p.
fn w21_0ad3d6_init_c_29(p:int) -> int = buf_set_u64(p, 928, 7813572100839661433) + buf_set_u64(p, 936, 7887324063362853922) + buf_set_u64(p, 944, 2484643539065269861) + buf_set_u64(p, 952, 8296257382974777702);
/// Initializes embedded script pool byte chunk 30 inside buffer p.
fn w21_0ad3d6_init_c_30(p:int) -> int = buf_set_u64(p, 960, 8387161756437275764) + buf_set_u64(p, 968, 7239381865414537059) + buf_set_u64(p, 976, 8026097854317734946) + buf_set_u64(p, 984, 7955997338080256620);
/// Initializes embedded script pool byte chunk 31 inside buffer p.
fn w21_0ad3d6_init_c_31(p:int) -> int = buf_set_u64(p, 992, 7647810402213788962) + buf_set_u64(p, 1000, 4189019938015309683) + buf_set_u64(p, 1008, 7575666048539439650) + buf_set_u64(p, 1016, 7308535343626199652);
/// Initializes embedded script pool byte chunk 32 inside buffer p.
fn w21_0ad3d6_init_c_32(p:int) -> int = buf_set_u64(p, 1024, 8368314976996124788) + buf_set_u64(p, 1032, 7809632284288249711) + buf_set_u64(p, 1040, 7021781903261573740) + buf_set_u64(p, 1048, 7020586781768840045);
/// Initializes embedded script pool byte chunk 33 inside buffer p.
fn w21_0ad3d6_init_c_33(p:int) -> int = buf_set_u64(p, 1056, 6877954452626761069) + buf_set_u64(p, 1064, 7954884599298092649) + buf_set_u64(p, 1072, 8247328338048999796) + buf_set_u64(p, 1080, 8241906366016611177);
/// Initializes embedded script pool byte chunk 34 inside buffer p.
fn w21_0ad3d6_init_c_34(p:int) -> int = buf_set_u64(p, 1088, 2482455837108172135) + buf_set_u64(p, 1096, 2478506369878227770) + buf_set_u64(p, 1104, 8083806782912275002) + buf_set_u64(p, 1112, 3328005536630534773);
/// Initializes embedded script pool byte chunk 35 inside buffer p.
fn w21_0ad3d6_init_c_35(p:int) -> int = buf_set_u64(p, 1120, 7021163923271659310) + buf_set_u64(p, 1128, 9042521213497734003) + buf_set_u64(p, 1136, 8245650509254523658) + buf_set_u64(p, 1144, 3471767485334840176);
/// Initializes embedded script pool byte chunk 36 inside buffer p.
fn w21_0ad3d6_init_c_36(p:int) -> int = buf_set_u64(p, 1152, 3547185471163608098) + buf_set_u64(p, 1160, 8027794314759384112) + buf_set_u64(p, 1168, 7813586423092224612) + buf_set_u64(p, 1176, 3180223499623149427);
/// Initializes embedded script pool byte chunk 37 inside buffer p.
fn w21_0ad3d6_init_c_37(p:int) -> int = buf_set_u64(p, 1184, 2482448084909518882) + buf_set_u64(p, 1192, 2478507435164334906) + buf_set_u64(p, 1200, 8097862866598044218) + buf_set_u64(p, 1208, 6879639210227101791);
/// Initializes embedded script pool byte chunk 38 inside buffer p.
fn w21_0ad3d6_init_c_38(p:int) -> int = buf_set_u64(p, 1216, 2462380940889253987) + buf_set_u64(p, 1224, 8389754676633367137) + buf_set_u64(p, 1232, 7953758411776729715) + buf_set_u64(p, 1240, 2466321629486343785);
/// Initializes embedded script pool byte chunk 39 inside buffer p.
fn w21_0ad3d6_init_c_39(p:int) -> int = buf_set_u64(p, 1248, 8314049735936992559) + buf_set_u64(p, 1256, 755898288869504883) + buf_set_u64(p, 1264, 7022364572554913024) + buf_set_u64(p, 1272, 7380384941914551410);
/// Initializes embedded script pool byte chunk 40 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_40(p:int) -> int = buf_set_u64(p, 1280, 7234298737310593887) + buf_set_u64(p, 1288, 8675450682576171125) + buf_set_u64(p, 1296, 8243129243130422528) + buf_set_u64(p, 1304, 8313474919189864303);
/// Initializes embedded script pool byte chunk 41 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_41(p:int) -> int = buf_set_u64(p, 1312, 7810649624635793780) + buf_set_u64(p, 1320, 6879655685872770918) + buf_set_u64(p, 1328, 7277936223479232883) + buf_set_u64(p, 1336, 7310014471041148524);
/// Initializes embedded script pool byte chunk 42 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_42(p:int) -> int = buf_set_u64(p, 1344, 7881137038742676845) + buf_set_u64(p, 1352, 7277943868638786661) + buf_set_u64(p, 1360, 8097314218616776300) + buf_set_u64(p, 1368, 7521960777602395247);
/// Initializes embedded script pool byte chunk 43 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_43(p:int) -> int = buf_set_u64(p, 1376, 6874301062282175333) + buf_set_u64(p, 1384, 8530225013358814574) + buf_set_u64(p, 1392, 14460142908306021) + buf_set_u64(p, 1400, 7380385078630304083);
/// Initializes embedded script pool byte chunk 44 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_44(p:int) -> int = buf_set_u64(p, 1408, 17296853162353247) + buf_set_u64(p, 1416, 4124579743304479776) + buf_set_u64(p, 1424, 7957695011148363296) + buf_set_u64(p, 1432, 2867724769177661);
/// Initializes embedded script pool byte chunk 45 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_45(p:int) -> int = buf_set_u64(p, 1440, 2305878503952631106) + buf_set_u64(p, 1448, 7813572867605226354) + buf_set_u64(p, 1456, 8583861153697718116) + buf_set_u64(p, 1464, 6874593516789264993);
/// Initializes embedded script pool byte chunk 46 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_46(p:int) -> int = buf_set_u64(p, 1472, 8241999772391404397) + buf_set_u64(p, 1480, 8317409014642990957) + buf_set_u64(p, 1488, 6876277969000595517) + buf_set_u64(p, 1496, 17296887169704301);
/// Initializes embedded script pool byte chunk 47 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_47(p:int) -> int = buf_set_u64(p, 1504, 720643506363003424) + buf_set_u64(p, 1512, 4706917328749940224) + buf_set_u64(p, 1520, 5935546677352088918) + buf_set_u64(p, 1528, 4414729762938112581);
/// Initializes embedded script pool byte chunk 48 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_48(p:int) -> int = buf_set_u64(p, 1536, 5639986676289974016) + buf_set_u64(p, 1544, 6512011836192147523) + buf_set_u64(p, 1552, 4846516741369451077) + buf_set_u64(p, 1560, 4755812559498596413);
/// Initializes embedded script pool byte chunk 49 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_49(p:int) -> int = buf_set_u64(p, 1568, 5783551418103451205) + buf_set_u64(p, 1576, 5281701257286081119) + buf_set_u64(p, 1584, 2327315652143825730) + buf_set_u64(p, 1592, 7453010377923194152);
/// Initializes embedded script pool byte chunk 50 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_50(p:int) -> int = buf_set_u64(p, 1600, 3274226249663473440) + buf_set_u64(p, 1608, 7810700184788431987) + buf_set_u64(p, 1616, 4849889998495426918) + buf_set_u64(p, 1624, 4997411534852153160);
/// Initializes embedded script pool byte chunk 51 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_51(p:int) -> int = buf_set_u64(p, 1632, 4414444942334578514) + buf_set_u64(p, 1640, 8675384376383062342) + buf_set_u64(p, 1648, 3684054882096211312) + buf_set_u64(p, 1656, 3474019357944722223);
/// Initializes embedded script pool byte chunk 52 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_52(p:int) -> int = buf_set_u64(p, 1664, 8386658438736912434) + w21_0ad3d6_set_b(p, 1672, 105) + w21_0ad3d6_set_b(p, 1673, 111) + w21_0ad3d6_set_b(p, 1674, 110) + w21_0ad3d6_set_b(p, 1675, 115) + w21_0ad3d6_set_b(p, 1676, 41) + w21_0ad3d6_set_b(p, 1677, 10) + w21_0ad3d6_set_b(p, 1678, 0);
/// Initializes embedded script pool chunk group 0 inside buffer p.
fn w21_0ad3d6_init_g_0(p:int) -> int = w21_0ad3d6_init_c_0(p) + w21_0ad3d6_init_c_1(p) + w21_0ad3d6_init_c_2(p) + w21_0ad3d6_init_c_3(p) + w21_0ad3d6_init_c_4(p) + w21_0ad3d6_init_c_5(p) + w21_0ad3d6_init_c_6(p) + w21_0ad3d6_init_c_7(p) + w21_0ad3d6_init_c_8(p) + w21_0ad3d6_init_c_9(p) + w21_0ad3d6_init_c_10(p) + w21_0ad3d6_init_c_11(p) + w21_0ad3d6_init_c_12(p) + w21_0ad3d6_init_c_13(p) + w21_0ad3d6_init_c_14(p) + w21_0ad3d6_init_c_15(p);
/// Initializes embedded script pool chunk group 1 inside buffer p.
fn w21_0ad3d6_init_g_1(p:int) -> int = w21_0ad3d6_init_c_16(p) + w21_0ad3d6_init_c_17(p) + w21_0ad3d6_init_c_18(p) + w21_0ad3d6_init_c_19(p) + w21_0ad3d6_init_c_20(p) + w21_0ad3d6_init_c_21(p) + w21_0ad3d6_init_c_22(p) + w21_0ad3d6_init_c_23(p) + w21_0ad3d6_init_c_24(p) + w21_0ad3d6_init_c_25(p) + w21_0ad3d6_init_c_26(p) + w21_0ad3d6_init_c_27(p) + w21_0ad3d6_init_c_28(p) + w21_0ad3d6_init_c_29(p) + w21_0ad3d6_init_c_30(p) + w21_0ad3d6_init_c_31(p);
/// Initializes embedded script pool chunk group 2 inside buffer p.
fn w21_0ad3d6_init_g_2(p:int) -> int = w21_0ad3d6_init_c_32(p) + w21_0ad3d6_init_c_33(p) + w21_0ad3d6_init_c_34(p) + w21_0ad3d6_init_c_35(p) + w21_0ad3d6_init_c_36(p) + w21_0ad3d6_init_c_37(p) + w21_0ad3d6_init_c_38(p) + w21_0ad3d6_init_c_39(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_40(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_41(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_42(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_43(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_44(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_45(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_46(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_47(p);
/// Initializes embedded script pool chunk group 3 inside buffer p.
fn w21_0ad3d6_init_g_3(p:int) -> int = w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_48(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_49(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_50(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_51(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_52(p);
/// Populates the complete embedded MCP benchmark script pool in buffer p.
fn w21_0ad3d6_init_pool(p:int) -> int = w21_0ad3d6_init_g_0(p) + w21_0ad3d6_init_g_1(p) + w21_0ad3d6_init_g_2(p) + w21_0ad3d6_init_g_3(p);

/// Perform now ms (effect: mmap).
effect(mmap) fn now_ms(ts:int) -> int =
  let r = 0 in
  let sec = k_get_u64_le(ts + r * 0, 0) in
  let nsec = k_get_u64_le(ts + r * 0, 8) in
  sec * 1000 + nsec / 1000000;

/// Bench once and return status code.
effect(fs_ro, fs_rw, proc, mmap) fn bench_once(ctx:int) -> int =
  let ts = k_get_u64_le(ctx, 120) in
  let t0 = now_ms(ts) in
  let rc = run_ctx(ctx + t0 * 0) in
  let t1 = now_ms(ts + rc * 0) in
  let u = k_put_u64_le(ctx, 112, t1 - t0) in
  rc + u * 0;

/// Loop step helper accumulating bench warm state.
effect(fs_ro, fs_rw, proc, mmap) fn bench_warm_step(acc:int, i:int, ctx:int) -> int =
  let rc = bench_once(ctx) in
  let dt = k_get_u64_le(ctx, 112) + rc * 0 in
  let sum = k_get_u64_le(ctx, 128) + dt in
  let mn = k_get_u64_le(ctx, 136) in
  let mx = k_get_u64_le(ctx, 144) in
  let nmn = dt < mn ? dt : mn in
  let nmx = dt > mx ? dt : mx in
  let u = k_put_u64_le(ctx, 128, sum) + k_put_u64_le(ctx, 136, nmn) + k_put_u64_le(ctx, 144, nmx) in
  acc + 1 + u * 0;

/// Run series and return status code.
effect(fs_ro, fs_rw, proc, mmap) fn run_series(ctx:int, lbl:int, in_b:int, in_l:int, runs:int) -> int =
  let pool = k_get_u64_le(ctx, 0) in
  let st = k_get_u64_le(ctx, 8) in
  let ui = k_put_u64_le(ctx, 64, in_b) + k_put_u64_le(ctx, 72, in_l) in
  let rc0 = bench_once(ctx + ui * 0) in
  let cold_ms = k_get_u64_le(ctx, 112) + rc0 * 0 in
  let us = k_put_u64_le(ctx, 128, 0) + k_put_u64_le(ctx, 136, 999999) + k_put_u64_le(ctx, 144, 0) in
  let wi = iterate(bench_warm_step, runs + us * 0, 0, ctx) in
  let sum = k_get_u64_le(ctx, 128) + wi * 0 in
  let mn = k_get_u64_le(ctx, 136) in
  let mx = k_get_u64_le(ctx, 144) in
  let avg = sum / runs in
  let w0 = emit_cstr(1, pool + 1440) in
  let w1 = emit_cstr(1, lbl + w0 * 0) in
  let w2 = emit_cstr(1, pool + 1447 + w1 * 0) in
  let w3 = emit_u64(1, st + w2 * 0, rc0) in
  let w4 = emit_cstr(1, pool + 1452 + w3 * 0) in
  let w5 = emit_u64(1, st + w4 * 0, cold_ms) in
  let w6 = emit_cstr(1, pool + 1462 + w5 * 0) in
  let w7 = emit_u64(1, st + w6 * 0, avg) in
  let w8 = emit_cstr(1, pool + 1476 + w7 * 0) in
  let w9 = emit_u64(1, st + w8 * 0, mn) in
  let w10 = emit_cstr(1, pool + 1490 + w9 * 0) in
  let w11 = emit_u64(1, st + w10 * 0, mx) in
  let w12 = emit_cstr(1, pool + 1504 + w11 * 0) in
  let w13 = emit_u64(1, st + w12 * 0, runs) in
  let w14 = emit_cstr(1, pool + 1511 + w13 * 0) in
  0 + w14 * 0;

effect(openat, read, write, close, mmap, proc, exit_group)
/// Entrypoint executing the zero-libc MCP benchmark harness.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(1048576) in
  let pool = mem + 0 in
  let ip = w21_0ad3d6_init_pool(pool) in
  let ctx = mem + 8192 + ip * 0 in
  let st = mem + 16384 in
  let pfd = mem + 20480 in
  let wstat = mem + 20512 in
  let ts = mem + 20544 in
  let argv = mem + 20800 in
  let envp = mem + 20832 in
  let out_b = mem + 32768 in
  let elf_b = mem + 131072 in
  let elf = pool + 22 in
  let uc = k_put_u64_le(ctx, 0, pool) + k_put_u64_le(ctx, 8, st) + k_put_u64_le(ctx, 16, pfd) + k_put_u64_le(ctx, 24, wstat) + k_put_u64_le(ctx, 32, argv) + k_put_u64_le(ctx, 40, envp) + k_put_u64_le(ctx, 48, out_b) + k_put_u64_le(ctx, 56, 65536) + k_put_u64_le(ctx, 80, pool + 0) + k_put_u64_le(ctx, 88, 0) + k_put_u64_le(ctx, 120, ts) in
  let ua = k_put_u64_le(argv, 0, elf) + k_put_u64_le(argv, 8, 0) + k_put_u64_le(envp, 0, 0) in
  let fd = sys_openat(0 - 100, elf + (uc + ua) * 0, 131072, 0) in
  fd < 0 ? fail_msg(pool + 1567, 1) :
  let elf_sz = read_all_fd(fd, elf_b, 800000, st) in
  let c0 = sys_close(fd + elf_sz * 0) in
  let s0 = emit_cstr(1, pool + 1400 + c0 * 0) in
  let s1 = emit_u64(1, st + s0 * 0, elf_sz) in
  let s2 = emit_cstr(1, pool + 1416 + s1 * 0) in
  let r0 = run_series(ctx + s2 * 0, pool + 1265, pool + 108, 106, 5) in
  let r1 = run_series(ctx + r0 * 0, pool + 1277, pool + 215, 101, 5) in
  let r2 = run_series(ctx + r1 * 0, pool + 1297, pool + 317, 102, 5) in
  let r3 = run_series(ctx + r2 * 0, pool + 1318, pool + 420, 137, 5) in
  let r4 = run_series(ctx + r3 * 0, pool + 1335, pool + 558, 145, 2) in
  let r5 = run_series(ctx + r4 * 0, pool + 1359, pool + 704, 152, 1) in
  let r6 = run_series(ctx + r5 * 0, pool + 1380, pool + 857, 407, 5) in
  let neg_cnt = count_sub(out_b + r6 * 0, k_get_u64_le(ctx, 96), pool + 94, 13, st + 64) in
  let n0 = emit_cstr(1, pool + 1513) in
  let n1 = emit_u64(1, st + n0 * 0, neg_cnt) in
  let n2 = emit_cstr(1, pool + 1537 + n1 * 0) in
  neg_cnt != 3 ? fail_msg(pool + 1620 + n2 * 0, 1) :
  let ok = emit_cstr(1, pool + 1541) in
  sys_exit(0 + ok * 0);
