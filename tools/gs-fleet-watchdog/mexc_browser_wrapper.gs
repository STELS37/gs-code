import "fleet_watchdog_helpers.gs"
// Pure-GS zero-libc replacement for /srv/projects/mexc/tools/browser_daemon.sh
// Prepares /srv/data/mexc/chrome-profile (0700), checks CDP port 19224 (0x4B18) in /proc/net/tcp{,6},
// preserves caller environment from /proc/self/environ, and execve()s Chromium directly.
import "std/slice.gs"

/// Writes a single byte value v to raw memory at offset o.
effect(mmap) fn mb_sb(dst:int, off:int, v:int) -> int = buf_set_byte(dst, off, v);




// Match ":4B18 " (port 19224 in uppercase hex) followed on the same line by state " 0A " (TCP_LISTEN).
/// Checks whether a 4-hex-digit port string equals 0x4B18 (19224).
effect(mmap) fn mb_hex4_is_19224(p:int, off:int) -> int =
  (buf_byte(p, off) & 255) == 52 &&
  (buf_byte(p, off + 1) & 255) == 66 &&
  (buf_byte(p, off + 2) & 255) == 49 &&
  (buf_byte(p, off + 3) & 255) == 56 &&
  (buf_byte(p, off + 4) & 255) == 32 ? 1 : 0;

/// Scans one byte while locating a LISTEN socket entry.
effect(mmap) fn mb_find_listen_step(acc:int, i:int, cfg:int) -> int =
  let found = acc >> 32 in
  found != 0 ? acc : (
    let buf = fw_get64(cfg, 0) in
    let n = fw_get64(cfg, 8) in
    let pos = acc & 4294967295 in
    pos >= n ? ((2 << 32) | pos) : (
      let c = buf_byte(buf, pos) & 255 in
      c == 10 ? ((2 << 32) | pos) : (
        c == 32 && pos + 3 < n &&
        (buf_byte(buf, pos + 1) & 255) == 48 &&
        (buf_byte(buf, pos + 2) & 255) == 65 &&
        (buf_byte(buf, pos + 3) & 255) == 32 ? ((1 << 32) | pos) : (pos + 1)
      )
    )
  );

/// Parses one line from /proc/net/tcp for port 19224.
effect(mmap) fn mb_scan_tcp_step(acc:int, i:int, cfg:int) -> int =
  let found = acc >> 32 in
  found != 0 ? acc : (
    let buf = fw_get64(cfg, 0) in
    let n = fw_get64(cfg, 8) in
    let pos = acc & 4294967295 in
    pos + 6 >= n ? acc : (
      let c = buf_byte(buf, pos) & 255 in
      c == 58 && mb_hex4_is_19224(buf, pos + 1) == 1 ? (
        let res = iterate(mb_find_listen_step, 80, pos + 6, cfg) in
        (res >> 32) == 1 ? ((1 << 32) | pos) : (pos + 1)
      ) : (pos + 1)
    )
  );

/// Returns 1 if port 19224 is present in /proc/net/tcp data.
effect(mmap) fn mb_has_port_19224(buf:int, n:int, cfg:int) -> int =
  let c0 = fw_put64(cfg, 0, buf) in
  let c1 = fw_put64(cfg, 8, n) in
  let r = iterate(mb_scan_tcp_step, 32000, (c0 + c1) & 0, cfg) in
  (r >> 32) == 1 ? 1 : 0;


/// Scans one environment variable entry for browser settings.
effect(mmap) fn mb_env_scan_step(acc:int, i:int, cfg:int) -> int =
  let raw = fw_get64(cfg, 0) in
  let elen = fw_get64(cfg, 8) in
  let envp = fw_get64(cfg, 16) in
  let pos = acc & 4294967295 in
  let cnt = acc >> 32 in
  pos >= elen || cnt >= 240 ? acc : (
    let wp = fw_put64(envp, cnt * 8, raw + pos) in
    let nul = iterate(fw_env_next_nul_step, 4096, pos + (wp & 0), cfg) & 4294967295 in
    ((cnt + 1) << 32) | (nul + 1)
  );

/// Writes the browser profile directory argument literal.
effect(mmap) fn mb_w_prof(d:int)->int =
  let c0=buf_set_u64(d, 0, 8386094136154026799) in
  let c1=buf_set_u64(d, 8, 7147040502409146209) in
  let c2=buf_set_u64(d, 16, 8246140831366345320) in
  let c3=mb_sb(d,24,111) + mb_sb(d,25,102) + mb_sb(d,26,105) + mb_sb(d,27,108) + mb_sb(d,28,101) + mb_sb(d,29,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes the /proc/net/tcp path literal into the buffer.
effect(mmap) fn mb_w_tcp4(d:int)->int =
  let c0=buf_set_u64(d, 0, 7308831349386932271) in
  let c1=mb_sb(d,8,116) + mb_sb(d,9,47) + mb_sb(d,10,116) + mb_sb(d,11,99) + mb_sb(d,12,112) + mb_sb(d,13,0) in
  (c0 + c1) & 0;

/// Writes the /proc/net/tcp6 path literal into the buffer.
effect(mmap) fn mb_w_tcp6(d:int)->int =
  let c0=buf_set_u64(d, 0, 7308831349386932271) in
  let c1=mb_sb(d,8,116) + mb_sb(d,9,47) + mb_sb(d,10,116) + mb_sb(d,11,99) + mb_sb(d,12,112) + mb_sb(d,13,54) + mb_sb(d,14,0) in
  (c0 + c1) & 0;

/// Writes the executable entrypoint path literal into the buffer.
effect(mmap) fn mb_w_ep(d:int)->int =
  let c0=buf_set_u64(d, 0, 7310238724270485551) in
  let c1=buf_set_u64(d, 8, 8244250809394488940) in
  let c2=mb_sb(d,16,111) + mb_sb(d,17,110) + mb_sb(d,18,0) in
  (c0 + c1 + c2) & 0;

/// Writes browser candidate binary path segment 0.
effect(mmap) fn mb_w_b0(d:int)->int =
  let c0=buf_set_u64(d, 0, 8030604434708001583) in
  let c1=buf_set_u64(d, 8, 7308549943212598634) in
  let c2=buf_set_u64(d, 16, 7074441913363817336) in
  let c3=buf_set_u64(d, 24, 3419202322158808946) in
  let c4=buf_set_u64(d, 32, 7887326241151412323) in
  let c5=buf_set_u64(d, 40, 7521907708211114285) in
  let c6=buf_set_u64(d, 48, 7956009158957690738) in
  let c7=buf_set_u64(d, 56, 8243948172292290677) in
  let c8=mb_sb(d,64,111) + mb_sb(d,65,109) + mb_sb(d,66,101) + mb_sb(d,67,0) in
  (c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0;

/// Writes browser candidate binary path segment 1.
effect(mmap) fn mb_w_b1(d:int)->int =
  let c0=buf_set_u64(d, 0, 7955998172649846063) in
  let c1=buf_set_u64(d, 8, 8460413700420428591) in
  let c2=mb_sb(d,16,109) + mb_sb(d,17,0) in
  (c0 + c1 + c2) & 0;

/// Writes browser candidate binary path segment 2.
effect(mmap) fn mb_w_b2(d:int)->int =
  let c0=buf_set_u64(d, 0, 7955998172649846063) in
  let c1=buf_set_u64(d, 8, 3271139895861536559) in
  let c2=mb_sb(d,16,99) + mb_sb(d,17,104) + mb_sb(d,18,114) + mb_sb(d,19,111) + mb_sb(d,20,109) + mb_sb(d,21,101) + mb_sb(d,22,0) in
  (c0 + c1 + c2) & 0;

/// Writes Chromium launch argument literal 1.
effect(mmap) fn mb_w_a1(d:int)->int =
  let c0=buf_set_u64(d, 0, 7218551557799095597) in
  let c1=buf_set_u64(d, 8, 4427717262637626465) in
  let c2=buf_set_u64(d, 16, 8386094136154026799) in
  let c3=buf_set_u64(d, 24, 7147040502409146209) in
  let c4=buf_set_u64(d, 32, 8246140831366345320) in
  let c5=mb_sb(d,40,111) + mb_sb(d,41,102) + mb_sb(d,42,105) + mb_sb(d,43,108) + mb_sb(d,44,101) + mb_sb(d,45,0) in
  (c0 + c1 + c2 + c3 + c4 + c5) & 0;

/// Writes Chromium launch argument literal 2.
effect(mmap) fn mb_w_a2(d:int)->int =
  let c0=buf_set_u64(d, 0, 7310590610773257517) in
  let c1=buf_set_u64(d, 8, 7595153050443277357) in
  let c2=buf_set_u64(d, 16, 7310015527465609070) in
  let c3=buf_set_u64(d, 24, 3471773051463234419) in
  let c4=mb_sb(d,32,46) + mb_sb(d,33,48) + mb_sb(d,34,46) + mb_sb(d,35,49) + mb_sb(d,36,0) in
  (c0 + c1 + c2 + c3 + c4) & 0;

/// Writes Chromium launch argument literal 3.
effect(mmap) fn mb_w_a3(d:int)->int =
  let c0=buf_set_u64(d, 0, 7310590610773257517) in
  let c1=buf_set_u64(d, 8, 7595153050443277357) in
  let c2=buf_set_u64(d, 16, 4428290156561000302) in
  let c3=mb_sb(d,24,49) + mb_sb(d,25,57) + mb_sb(d,26,50) + mb_sb(d,27,50) + mb_sb(d,28,52) + mb_sb(d,29,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes Chromium launch argument literal 4.
effect(mmap) fn mb_w_a4(d:int)->int =
  let c0=buf_set_u64(d, 0, 7953765055893220653) in
  let c1=mb_sb(d,8,100) + mb_sb(d,9,98) + mb_sb(d,10,111) + mb_sb(d,11,120) + mb_sb(d,12,0) in
  (c0 + c1) & 0;

/// Writes Chromium launch argument literal 5.
effect(mmap) fn mb_w_a5(d:int)->int =
  let c0=buf_set_u64(d, 0, 7809911852131167533) in
  let c1=buf_set_u64(d, 8, 7526409388796685669) in
  let c2=buf_set_u64(d, 16, 28542640894324077) in
  (c0 + c1 + c2) & 0;

/// Writes Chromium launch argument literal 6.
effect(mmap) fn mb_w_a6(d:int)->int =
  let c0=buf_set_u64(d, 0, 8244232938207456557) in
  let c1=mb_sb(d,8,115) + mb_sb(d,9,116) + mb_sb(d,10,45) + mb_sb(d,11,114) + mb_sb(d,12,117) + mb_sb(d,13,110) + mb_sb(d,14,0) in
  (c0 + c1) & 0;

/// Writes Chromium launch argument literal 7.
effect(mmap) fn mb_w_a7(d:int)->int =
  let c0=buf_set_u64(d, 0, 7378413710822223149) in
  let c1=buf_set_u64(d, 8, 8030589032921331041) in
  let c2=buf_set_u64(d, 16, 7307199442252559223) in
  let c3=mb_sb(d,24,99) + mb_sb(d,25,107) + mb_sb(d,26,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes Chromium launch argument literal 8.
effect(mmap) fn mb_w_a8(d:int)->int =
  let c0=buf_set_u64(d, 0, 8032015399831743789) in
  let c1=buf_set_u64(d, 8, 7310027691114980466) in
  let c2=mb_sb(d,16,61) + mb_sb(d,17,98) + mb_sb(d,18,97) + mb_sb(d,19,115) + mb_sb(d,20,105) + mb_sb(d,21,99) + mb_sb(d,22,0) in
  (c0 + c1 + c2) & 0;

/// Writes Chromium launch argument literal 9.
effect(mmap) fn mb_w_a9(d:int)->int =
  let c0=buf_set_u64(d, 0, 8029123624423468333) in
  let c1=buf_set_u64(d, 8, 7521989279135656803) in
  let c2=mb_sb(d,16,97) + mb_sb(d,17,105) + mb_sb(d,18,110) + mb_sb(d,19,0) in
  (c0 + c1 + c2) & 0;

/// Writes Chromium launch argument literal 10.
effect(mmap) fn mb_w_a10(d:int)->int =
  let c0=buf_set_u64(d, 0, 7146486327140429101) in
  let c1=buf_set_u64(d, 8, 8244230739016049505) in
  let c2=buf_set_u64(d, 16, 7308549921755508541) in
  let c3=buf_set_u64(d, 24, 7885647265215112056) in
  let c4=buf_set_u64(d, 32, 7521962881230665065) in
  let c5=mb_sb(d,40,101) + mb_sb(d,41,0) in
  (c0 + c1 + c2 + c3 + c4 + c5) & 0;

/// Writes Chromium launch argument literal 11.
effect(mmap) fn mb_w_a11(d:int)->int =
  let c0=buf_set_u64(d, 0, 7146486327140429101) in
  let c1=buf_set_u64(d, 8, 8820707983993889633) in
  let c2=buf_set_u64(d, 16, 4051040852757593445) in
  let c3=mb_sb(d,24,54) + mb_sb(d,25,52) + mb_sb(d,26,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes Chromium launch argument literal 12.
effect(mmap) fn mb_w_a12(d:int)->int =
  let c0=buf_set_u64(d, 0, 3270010684366990637) in
  let c1=buf_set_u64(d, 8, 7598466909870448995) in
  let c2=buf_set_u64(d, 16, 3978709501698991482) in
  let c3=mb_sb(d,24,50) + mb_sb(d,25,49) + mb_sb(d,26,54) + mb_sb(d,27,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes Chromium launch argument literal 13.
effect(mmap) fn mb_w_a13(d:int)->int =
  let c0=buf_set_u64(d, 0, 7020098264559660333) in
  let c1=buf_set_u64(d, 8, 8674334398092243815) in
  let c2=buf_set_u64(d, 16, 7021238457866153773) in
  let c3=buf_set_u64(d, 24, 4424076802283890019) in
  let c4=mb_sb(d,32,51) + mb_sb(d,33,56) + mb_sb(d,34,52) + mb_sb(d,35,0) in
  (c0 + c1 + c2 + c3 + c4) & 0;

/// Writes Chromium launch argument literal 14.
effect(mmap) fn mb_w_a14(d:int)->int =
  let c0=buf_set_u64(d, 0, 8243105118282722605) in
  let c1=buf_set_u64(d, 8, 7305805557824057957) in
  let c2=buf_set_u64(d, 16, 8388356080508171123) in
  let c3=mb_sb(d,24,61) + mb_sb(d,25,52) + mb_sb(d,26,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes Chromium launch argument literal 15.
effect(mmap) fn mb_w_a15(d:int)->int =
  let c0=buf_set_u64(d, 0, 8606207838306905389) in
  let c1=buf_set_u64(d, 8, 3760854669885797165) in
  let c2=buf_set_u64(d, 16, 13563782423654452) in
  (c0 + c1 + c2) & 0;

/// Writes Chromium launch argument literal 16.
effect(mmap) fn mb_w_a16(d:int)->int =
  let c0=buf_set_u64(d, 0, 7295100695188614445) in
  let c1=mb_sb(d,8,110) + mb_sb(d,9,45) + mb_sb(d,10,85) + mb_sb(d,11,83) + mb_sb(d,12,0) in
  (c0 + c1) & 0;

/// Writes Chromium launch argument literal 17.
effect(mmap) fn mb_w_a17(d:int)->int =
  let c0=buf_set_u64(d, 0, 3400000511170344040) in
  let c1=buf_set_u64(d, 8, 7167590326565566327) in
  let c2=mb_sb(d,16,46) + mb_sb(d,17,99) + mb_sb(d,18,111) + mb_sb(d,19,109) + mb_sb(d,20,47) + mb_sb(d,21,0) in
  (c0 + c1 + c2) & 0;

/// Copies one remaining tail byte between buffers.
effect(mmap) fn mb_copy_tail_step(acc:int, i:int, cfg:int) -> int =
  let tbuf = fw_get64(cfg, 24) in
  let src_off = fw_get64(cfg, 32) in
  let len = fw_get64(cfg, 40) in
  i >= len ? acc : (
    let w = buf_set_byte(tbuf, i, buf_byte(tbuf, src_off + i) & 255) in
    acc + (w & 0)
  );

/// Reads and scans one chunk from /proc/net/tcp*.
effect(mmap, read, fs_ro, proc) fn mb_read_tcp_chunk_step(acc:int, i:int, cfg:int) -> int =
  let state = acc >> 32 in
  state != 0 ? acc : (
    let carry = acc & 4294967295 in
    let fd = fw_get64(cfg, 16) in
    let tbuf = fw_get64(cfg, 24) in
    let nr = sys_read(fd, tbuf + carry, 31800) in
    nr <= 0 ? ((2 << 32) | carry) : (
      let total = carry + nr in
      let hit = mb_has_port_19224(tbuf, total, cfg) in
      hit == 1 ? ((1 << 32) | total) : (
        total <= 128 ? total : (
          let s0 = fw_put64(cfg, 32, total - 128) in
          let s1 = fw_put64(cfg, 40, 128) in
          let cp = iterate(mb_copy_tail_step, 128, (s0 + s1) & 0, cfg) in
          128 + (cp & 0)
        )
      )
    )
  );

/// Checks /proc/net/tcp and /proc/net/tcp6 for active port 19224.
effect(mmap, openat, read, close, fs_ro, proc) fn mb_check_proc_tcp(path:int, tbuf:int, cfg:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (
    let c16 = fw_put64(cfg, 16, fd) in
    let c24 = fw_put64(cfg, 24, tbuf) in
    let res = iterate(mb_read_tcp_chunk_step, 512, (c16 + c24) & 0, cfg) in
    let cl = sys_close(fd) in
    (res >> 32) == 1 ? (1 + (cl & 0)) : (0 + (cl & 0))
  );

/// Zero-fills one padding byte in the argv/env workspace.
effect(mmap) fn mb_fill_pad_step(acc:int, i:int, cfg:int) -> int =
  let tbuf = fw_get64(cfg, 24) in
  let w = buf_set_byte(tbuf, i, 32) in
  acc + (w & 0);

/// Runs the built-in TCP port matcher and argv self-tests.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn mb_run_selftest(mem:int, cfg:int) -> int =
  let tbuf = mem + 8192 in
  let w0 = mb_sb(tbuf, 0, 58) + mb_sb(tbuf, 1, 52) + mb_sb(tbuf, 2, 66) + mb_sb(tbuf, 3, 49) + mb_sb(tbuf, 4, 56) + mb_sb(tbuf, 5, 32) in
  let w1 = mb_sb(tbuf, 6, 48) + mb_sb(tbuf, 7, 48) + mb_sb(tbuf, 8, 58) + mb_sb(tbuf, 9, 48) + mb_sb(tbuf, 10, 48) + mb_sb(tbuf, 11, 32) in
  let w2 = mb_sb(tbuf, 12, 48) + mb_sb(tbuf, 13, 65) + mb_sb(tbuf, 14, 32) + mb_sb(tbuf, 15, 10) in
  let hit = mb_has_port_19224(tbuf, 16 + ((w0 + w1 + w2) & 0), cfg) in
  let m0 = mb_sb(tbuf, 13, 54) in
  let miss = mb_has_port_19224(tbuf, 16 + (m0 & 0), cfg) in
  let p0 = fw_put64(cfg, 24, tbuf) in
  let pf = iterate(mb_fill_pad_step, 31796, p0 & 0, cfg) in
  let q0 = mb_sb(tbuf, 31796, 58) + mb_sb(tbuf, 31797, 52) + mb_sb(tbuf, 31798, 66) + mb_sb(tbuf, 31799, 49) + mb_sb(tbuf, 31800, 56) + mb_sb(tbuf, 31801, 32) in
  let q1 = mb_sb(tbuf, 31802, 48) + mb_sb(tbuf, 31803, 48) + mb_sb(tbuf, 31804, 58) + mb_sb(tbuf, 31805, 48) + mb_sb(tbuf, 31806, 48) + mb_sb(tbuf, 31807, 32) in
  let q2 = mb_sb(tbuf, 31808, 48) + mb_sb(tbuf, 31809, 65) + mb_sb(tbuf, 31810, 32) + mb_sb(tbuf, 31811, 10) in
  let bhit = mb_has_port_19224(tbuf, 31812 + ((pf + q0 + q1 + q2) & 0), cfg) in
  let o0 = fw_put64(cfg, 32, 31812 - 128) in
  let o1 = fw_put64(cfg, 40, 128) in
  let ocp = iterate(mb_copy_tail_step, 128, (o0 + o1) & 0, cfg) in
  let ohit = mb_has_port_19224(tbuf, 128 + (ocp & 0), cfg) in
  hit != 1 || miss != 0 || bhit != 1 || ohit != 1 ? sys_exit(11) : (
    let ow = sys_write(1, "MEXC_BROWSER_WRAPPER_SELFTEST=PASS port=19224\n", 46) in
    sys_exit(ow == 46 ? 0 : 16)
  );

/// Selects the first existing executable Chromium binary path.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn mb_pick_bin(b0:int, b1:int, b2:int) -> int =
  let f0 = sys_openat(0 - 100, b0, 131072, 0) in
  f0 >= 0 ? (let c0 = sys_close(f0) in b0 + (c0 & 0)) : (
    let f1 = sys_openat(0 - 100, b1, 131072, 0) in
    f1 >= 0 ? (let c1 = sys_close(f1) in b1 + (c1 & 0)) : (
      let f2 = sys_openat(0 - 100, b2, 131072, 0) in
      f2 >= 0 ? (let c2 = sys_close(f2) in b2 + (c2 & 0)) : 0
    )
  );

/// Populates the execve argv array for headless Chromium launch.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn mb_fill_argv(argv:int, abuf:int, bin:int) -> int =
  let s1 = mb_w_a1(abuf + 0) in let s2 = mb_w_a2(abuf + 96) in let s3 = mb_w_a3(abuf + 192) in
  let s4 = mb_w_a4(abuf + 288) in let s5 = mb_w_a5(abuf + 384) in let s6 = mb_w_a6(abuf + 480) in
  let s7 = mb_w_a7(abuf + 576) in let s8 = mb_w_a8(abuf + 672) in let s9 = mb_w_a9(abuf + 768) in
  let s10 = mb_w_a10(abuf + 864) in let s11 = mb_w_a11(abuf + 960) in let s12 = mb_w_a12(abuf + 1056) in
  let s13 = mb_w_a13(abuf + 1152) in let s14 = mb_w_a14(abuf + 1248) in let s15 = mb_w_a15(abuf + 1344) in
  let s16 = mb_w_a16(abuf + 1440) in let s17 = mb_w_a17(abuf + 1536) in
  let ws = (s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8 + s9 + s10 + s11 + s12 + s13 + s14 + s15 + s16 + s17) & 0 in
  let p0 = fw_put64(argv, 0, bin + ws) in
  let p1 = fw_put64(argv, 8, abuf + 0) in let p2 = fw_put64(argv, 16, abuf + 96) in let p3 = fw_put64(argv, 24, abuf + 192) in
  let p4 = fw_put64(argv, 32, abuf + 288) in let p5 = fw_put64(argv, 40, abuf + 384) in let p6 = fw_put64(argv, 48, abuf + 480) in
  let p7 = fw_put64(argv, 56, abuf + 576) in let p8 = fw_put64(argv, 64, abuf + 672) in let p9 = fw_put64(argv, 72, abuf + 768) in
  let p10 = fw_put64(argv, 80, abuf + 864) in let p11 = fw_put64(argv, 88, abuf + 960) in let p12 = fw_put64(argv, 96, abuf + 1056) in
  let p13 = fw_put64(argv, 104, abuf + 1152) in let p14 = fw_put64(argv, 112, abuf + 1248) in let p15 = fw_put64(argv, 120, abuf + 1344) in
  let p16 = fw_put64(argv, 128, abuf + 1440) in let p17 = fw_put64(argv, 136, abuf + 1536) in let p18 = fw_put64(argv, 144, 0) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15 + p16 + p17 + p18) & 0;

/// Invokes execve to launch Chromium with the prepared argv.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn mb_exec_chromium(mem:int, cfg:int, bin:int) -> int =
  let epath = mem + 512 in
  let argv = mem + 1280 in
  let envp = mem + 1536 in
  let abuf = mem + 4096 in
  let eraw = mem + 40960 in
  let ep0 = mb_w_ep(epath) in
  let efd = sys_openat(0 - 100, epath + (ep0 & 0), 131072, 0) in
  let enr = efd >= 0 ? sys_read(efd, eraw, 24000) : 0 in
  let ecl = efd >= 0 ? sys_close(efd) : 0 in
  let eterm = enr > 0 ? mb_sb(eraw, enr, 0) : 0 in
  let c0 = fw_put64(cfg, 0, eraw) in
  let c1 = fw_put64(cfg, 8, enr > 0 ? enr : 0) in
  let c2 = fw_put64(cfg, 16, envp) in
  let scan = enr > 0 ? iterate(mb_env_scan_step, 240, (c0 + c1 + c2 + ecl + eterm) & 0, cfg) : 0 in
  let ecnt = scan >> 32 in
  let pe_end = fw_put64(envp, ecnt * 8, 0) in
  let af = mb_fill_argv(argv, abuf, bin) in
  let ex = sys_execve(bin + ((pe_end + af) & 0), argv, envp) in
  sys_exit(ex != 0 ? 127 : 0);

/// Checks port state and runs or skips Chromium exec.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn mb_run_exec(mem:int, cfg:int) -> int =
  let prof = mem + 256 in
  let tcp4 = mem + 384 in
  let tcp6 = mem + 448 in
  let tbuf = mem + 8192 in
  let wp = mb_w_prof(prof) in
  let mk = sys_mkdirat(0 - 100, prof + (wp & 0), 448) in
  let wt4 = mb_w_tcp4(tcp4) in
  let wt6 = mb_w_tcp6(tcp6) in
  let occ4 = mb_check_proc_tcp(tcp4 + ((mk + wt4) & 0), tbuf, cfg) in
  let occ6 = occ4 == 1 ? 1 : mb_check_proc_tcp(tcp6 + (wt6 & 0), tbuf, cfg) in
  occ6 == 1 ? (
    let ew = sys_write(2, "MEXC CDP port 19224 is already occupied; refusing ambiguous browser start\n", 74) in
    sys_exit(98 + (ew & 0))
  ) : (
    let b0 = mem + 640 in
    let b1 = mem + 896 in
    let b2 = mem + 1024 in
    let wb0 = mb_w_b0(b0) in
    let wb1 = mb_w_b1(b1) in
    let wb2 = mb_w_b2(b2) in
    let bin = mb_pick_bin(b0 + (wb0 & 0), b1 + (wb1 & 0), b2 + (wb2 & 0)) in
    bin == 0 ? (
      let ew = sys_write(2, "Chromium executable not found\n", 30) in
      sys_exit(3 + (ew & 0))
    ) : mb_exec_chromium(mem, cfg, bin)
  );

/// Entry point for mexc_browser_wrapper CLI.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let cfg = mem in
  let argc = cli_argc() in
  fw_is_selftest(argc) == 1 ? mb_run_selftest(mem, cfg) : mb_run_exec(mem, cfg);
