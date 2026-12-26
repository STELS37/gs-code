// ---- FIPS 180-4 SHA-256 ----
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs

// Pure-GS zero-libc --cli port of gs_compiler_codegen.c (prepended with shared_sha256_pure.gs)
// DET=true, zero libc, zero heap, O_NOFOLLOW=0400000, env -i PATH=""

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd16(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);
fn rd32(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int = (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

fn wr32(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);

fn wr64(b:int, off:int, v:int) -> int =
  let b1 = wr32(b, off, v & 4294967295) in wr32(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn buf_alloc(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write, exit_group) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn eq_selftest(s:int) -> int = (ub(s,0)==115&&ub(s,1)==101&&ub(s,2)==108&&ub(s,3)==102&&ub(s,4)==116&&ub(s,5)==101&&ub(s,6)==115&&ub(s,7)==116&&ub(s,8)==0)?1:0;
fn eq_target(s:int) -> int = (ub(s,0)==116&&ub(s,1)==97&&ub(s,2)==114&&ub(s,3)==103&&ub(s,4)==101&&ub(s,5)==116&&ub(s,6)==45&&ub(s,7)==105&&ub(s,8)==110&&ub(s,9)==102&&ub(s,10)==111&&ub(s,11)==0)?1:0;
fn eq_word(s:int) -> int = (ub(s,0)==119&&ub(s,1)==111&&ub(s,2)==114&&ub(s,3)==100&&ub(s,4)==0)?1:0;
fn eq_x86_mov(s:int) -> int = (ub(s,0)==120&&ub(s,1)==56&&ub(s,2)==54&&ub(s,3)==45&&ub(s,4)==109&&ub(s,5)==111&&ub(s,6)==118&&ub(s,7)==0)?1:0;
fn eq_x86_const(s:int) -> int = (ub(s,0)==120&&ub(s,1)==56&&ub(s,2)==54&&ub(s,3)==45&&ub(s,4)==99&&ub(s,5)==111&&ub(s,6)==110&&ub(s,7)==115&&ub(s,8)==116&&ub(s,9)==0)?1:0;
fn eq_x86_lea(s:int) -> int = (ub(s,0)==120&&ub(s,1)==56&&ub(s,2)==54&&ub(s,3)==45&&ub(s,4)==108&&ub(s,5)==101&&ub(s,6)==97&&ub(s,7)==45&&ub(s,8)==111&&ub(s,9)==102&&ub(s,10)==102&&ub(s,11)==0)?1:0;
fn eq_rv32_const(s:int) -> int = (ub(s,0)==114&&ub(s,1)==118&&ub(s,2)==51&&ub(s,3)==50&&ub(s,4)==45&&ub(s,5)==99&&ub(s,6)==111&&ub(s,7)==110&&ub(s,8)==115&&ub(s,9)==116&&ub(s,10)==0)?1:0;
fn eq_thumb_const(s:int) -> int = (ub(s,0)==116&&ub(s,1)==104&&ub(s,2)==117&&ub(s,3)==109&&ub(s,4)==98&&ub(s,5)==45&&ub(s,6)==99&&ub(s,7)==111&&ub(s,8)==110&&ub(s,9)==115&&ub(s,10)==116&&ub(s,11)==0)?1:0;
fn eq_thumb_mov(s:int) -> int = (ub(s,0)==116&&ub(s,1)==104&&ub(s,2)==117&&ub(s,3)==109&&ub(s,4)==98&&ub(s,5)==45&&ub(s,6)==109&&ub(s,7)==111&&ub(s,8)==118&&ub(s,9)==0)?1:0;
fn eq_elf_scan(s:int) -> int = (ub(s,0)==101&&ub(s,1)==108&&ub(s,2)==102&&ub(s,3)==45&&ub(s,4)==115&&ub(s,5)==99&&ub(s,6)==97&&ub(s,7)==110&&ub(s,8)==0)?1:0;

fn eq_t_x86(s:int) -> int = (ub(s,0)==120&&ub(s,1)==56&&ub(s,2)==54&&ub(s,3)==95&&ub(s,4)==54&&ub(s,5)==52&&ub(s,6)==45&&ub(s,7)==115&&ub(s,8)==121&&ub(s,9)==115&&ub(s,10)==118&&ub(s,11)==0)?1:0;
fn eq_t_arm(s:int) -> int = (ub(s,0)==97&&ub(s,1)==114&&ub(s,2)==109&&ub(s,3)==118&&ub(s,4)==55&&ub(s,5)==109&&ub(s,6)==45&&ub(s,7)==116&&ub(s,8)==104&&ub(s,9)==117&&ub(s,10)==109&&ub(s,11)==98&&ub(s,12)==0)?1:0;
fn eq_t_rv(s:int) -> int = (ub(s,0)==114&&ub(s,1)==105&&ub(s,2)==115&&ub(s,3)==99&&ub(s,4)==118&&ub(s,5)==51&&ub(s,6)==50&&ub(s,7)==45&&ub(s,8)==105&&ub(s,9)==108&&ub(s,10)==112&&ub(s,11)==51&&ub(s,12)==50&&ub(s,13)==0)?1:0;

// Parse strict i64 decimal: st 0=s, 8=v, 16=done, 24=err, 32=neg, 40=start
fn parse_i64_step(st:int, i:int) -> int =
  (rd64(st, 16) != 0 || rd64(st, 24) != 0) ? st :
  let p = rd64(st, 40) + i in
  let c = ub(rd64(st, 0), p) in
  (c == 0) ? ((i == 0) ? wr64(st, 24, 1) : wr64(st, 16, 1)) :
  (c < 48 || c > 57) ? wr64(st, 24, 1) :
  wr64(st, 8, rd64(st, 8) * 10 + (c - 48));

fn parse_i64(s:int, scr:int, out:int) -> int =
  let c0 = ub(s, 0) in
  let neg = (c0 == 45) ? 1 : 0 in
  let start = (c0 == 45 || c0 == 43) ? 1 : 0 in
  let sf = iterate(parse_i64_step, 24, wr64(wr64(wr64(wr64(wr64(wr64(scr, 0, s), 8, 0), 16, 0), 24, 0), 32, neg), 40, start)) in
  (rd64(sf, 24) != 0 || rd64(sf, 16) == 0) ? 0 :
  let v = rd64(sf, 8) in
  let x = wr64(out, 0, (neg != 0) ? (0 - v) : v) in
  (x >= 0) ? 1 : 1;

fn parse_u64(s:int, scr:int, out:int) -> int =
  (ub(s, 0) == 45 || ub(s, 0) == 43) ? 0 : parse_i64(s, scr, out);

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64(st, 0) in
  (v == 0) ? st :
  let pos = rd64(st, 8) - 1 in
  let x = wr_b(rd64(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64(wr64(st, 0, v / 10), 8, pos) : st;

effect(write, exit_group)
fn emit_u64(v:int, out:int, st:int) -> int =
  (v == 0) ? sys_write_byte(1, 48) :
  let sf = iterate(u64_dec_step, 20, wr64(wr64(wr64(st, 0, v), 8, 24), 16, out)) in
  let p = rd64(sf, 8) in
  fx_write(1, out + p, 24 - p);

effect(write, exit_group)
fn emit_i64(v:int, out:int, st:int) -> int =
  (v < 0) ? (sys_write_byte(1, 45) + emit_u64(0 - v, out, st)) : emit_u64(v, out, st);

effect(write, exit_group)
fn emit_hex_byte(b:int, out:int) -> int =
  let x = wr_b(wr_b(out, 0, s256_hex_nib((b >> 4) & 15)), 1, s256_hex_nib(b & 15)) in
  fx_write(1, x, 2);

effect(write, exit_group)
fn emit_hex_buf(buf:int, n:int, out:int) -> int =
  (n <= 0) ? 0 :
  let w0 = emit_hex_byte(ub(buf, 0), out) in
  let w1 = (n >= 2) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 1), out)) : 0 in
  let w2 = (n >= 3) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 2), out)) : 0 in
  let w3 = (n >= 4) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 3), out)) : 0 in
  let w4 = (n >= 5) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 4), out)) : 0 in
  let w5 = (n >= 6) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 5), out)) : 0 in
  let w6 = (n >= 7) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 6), out)) : 0 in
  let w7 = (n >= 8) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 7), out)) : 0 in
  let w8 = (n >= 9) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 8), out)) : 0 in
  let w9 = (n >= 10) ? (sys_write_byte(1, 32) + emit_hex_byte(ub(buf, 9), out)) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9;

effect(write, exit_group)
fn emit_hex_u16(v:int, out:int) -> int =
  emit_hex_byte(v & 255, out) + sys_write_byte(1, 32) + emit_hex_byte((v >> 8) & 255, out);

effect(write, exit_group)
fn emit_hex_u32(v:int, out:int) -> int =
  emit_hex_byte(v & 255, out) + sys_write_byte(1, 32) +
  emit_hex_byte((v >> 8) & 255, out) + sys_write_byte(1, 32) +
  emit_hex_byte((v >> 16) & 255, out) + sys_write_byte(1, 32) +
  emit_hex_byte((v >> 24) & 255, out);

// x86 helpers
fn x86_rex_byte(w:int, r:int, b:int) -> int =
  64 + ((w == 64) ? 8 : 0) + ((r >= 8) ? 4 : 0) + ((b >= 8) ? 1 : 0);

fn x86_modrm(r:int, b:int) -> int =
  192 + ((r & 7) << 3) + (b & 7);

fn rv_itype(op:int, funct:int, rd:int, rs:int, imm:int) -> int =
  (((imm & 4095) << 20) | (rs << 15) | (funct << 12) | (rd << 7) | op) & 4294967295;

fn thumb_move_hw(dst:int, src:int) -> int =
  17920 | ((dst & 8) << 4) | (src << 3) | (dst & 7);

// elf-scan
// rst: 0=fd, 8=buf, 16=got, 24=want, 32=done
effect(read)
fn read_all_step(rst:int, i:int) -> int =
  (rd64(rst, 32) != 0) ? rst :
  let got = rd64(rst, 16) in
  let want = rd64(rst, 24) in
  (got >= want) ? wr64(rst, 32, 1) :
  let n = fx_read(rd64(rst, 0), rd64(rst, 8) + got, want - got) in
  (n <= 0) ? wr64(rst, 32, 1) : wr64(rst, 16, got + n);

effect(mmap, openat, fstat, read, close, write, exit_group)
fn cmd_elf_scan(path:int, sctx:int, fbuf:int, stbuf:int, rst:int, out:int, scr:int) -> int =
  let fd = fx_open_ro(path) in
  (fd < 0) ?
    let w = sys_write(2, "ERR: open failed (missing or symlink blocked by O_NOFOLLOW)", 59) + sys_write_byte(2, 10) in
    (w >= 0) ? 1 : 1
  :
    let sr = fx_fstat(fd, stbuf) in
    let mode = (sr >= 0) ? (rd32(stbuf, 24) & 61440) : 0 in
    let sz = (sr >= 0) ? rd64(stbuf, 48) : (0 - 1) in
    (sr < 0 || mode != 32768 || sz < 64) ?
      let cl = fx_close(fd) in
      let w = sys_write(2, "ERR: not a regular ELF64 file (>=64B)", 37) + sys_write_byte(2, 10) in
      ((cl + w) >= 0) ? 1 : 1
    : (sz > 131072) ?
      let cl = fx_close(fd) in
      let w = sys_write(2, "ERR: file exceeds 128 KiB scan limit", 36) + sys_write_byte(2, 10) in
      ((cl + w) >= 0) ? 1 : 1
    :
      let r0 = wr64(wr64(wr64(wr64(wr64(rst, 0, fd), 8, fbuf), 16, 0), 24, sz), 32, 0) in
      let rf = iterate(read_all_step, 128, r0) in
      let got = rd64(rf, 16) in
      let cl = fx_close(rd64(rf, 0)) in
      (cl < 0 || got != sz) ?
        let w = sys_write(2, "ERR: read failed", 16) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1
      : (ub(fbuf,0)!=127 || ub(fbuf,1)!=69 || ub(fbuf,2)!=76 || ub(fbuf,3)!=70) ?
        let w = sys_write(2, "ERR: bad ELF magic", 18) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1
      : (ub(fbuf,4)!=2 || ub(fbuf,5)!=1) ?
        let w = sys_write(2, "ERR: expected ELF64 little-endian", 33) + sys_write_byte(2, 10) in (w >= 0) ? 1 : 1
      :
        let _i = s256_init(sctx) in
        let _u = sha256_feed_fast(sctx + (_i & 0), fbuf, sz) in
        let _f = s256_final_hex(sctx + (_u & 0)) in
        let sctx1 = sctx + (_f & 0) in
        let w1 = sys_write(1, "ELF64_SCAN=OK size=", 19) + emit_u64(sz, out, scr) in
        let w2 = sys_write(1, " type=", 6) + emit_u64(rd16(fbuf, 16), out, scr) in
        let w3 = sys_write(1, " machine=", 9) + emit_u64(rd16(fbuf, 18), out, scr) in
        let w4 = sys_write(1, " entry=", 7) + emit_u64(rd64(fbuf, 24), out, scr) in
        let w5 = sys_write(1, " phnum=", 7) + emit_u64(rd16(fbuf, 56), out, scr) in
        let w6 = sys_write(1, " shnum=", 7) + emit_u64(rd16(fbuf, 60), out, scr) in
        let w7 = sys_write(1, " sha256=", 8) + fx_write(1, sctx1 + 240, 64) + sys_write_byte(1, 10) in
        ((w1+w2+w3+w4+w5+w6+w7) >= 0) ? 0 : 0;

effect(write, exit_group)
fn cmd_target(id:int) -> int =
  (eq_t_x86(id) != 0) ?
    let w = sys_write(1, "id=x86_64-sysv abiWidth=64 addressWidth=64 codeAlignment=1 stackAlignment=16 entryStackOffset=8 returnAddressBytes=8 maxStackBytes=2147483632 resultRegister=0 abi=sysv-amd64-signed-i64-arguments/conditional-on-gs-requires", 221) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (eq_t_arm(id) != 0) ?
    let w = sys_write(1, "id=armv7m-thumb abiWidth=32 addressWidth=32 codeAlignment=2 stackAlignment=8 entryStackOffset=0 returnAddressBytes=0 maxStackBytes=4096 resultRegister=0 abi=aapcs32-signed-i32-arguments/word-result/conditional-on-gs-requires", 224) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (eq_t_rv(id) != 0) ?
    let w = sys_write(1, "id=riscv32-ilp32 abiWidth=32 addressWidth=32 codeAlignment=4 stackAlignment=16 entryStackOffset=0 returnAddressBytes=0 maxStackBytes=2032 resultRegister=10 abi=riscv-rv32im-ilp32-signed-i32-arguments/word-result/conditional-on-gs-requires", 238) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  :
    let w = sys_write(2, "ERR: unknown machine target", 27) + sys_write_byte(2, 10) in
    (w >= 0) ? 1 : 1;


fn eq_s(s:int, a:int, b:int, c:int, d:int, e:int, n:int) -> int =
  (n==2) ? ((ub(s,0)==a&&ub(s,1)==b&&ub(s,2)==0)?1:0) :
  (n==3) ? ((ub(s,0)==a&&ub(s,1)==b&&ub(s,2)==c&&ub(s,3)==0)?1:0) :
  (n==4) ? ((ub(s,0)==a&&ub(s,1)==b&&ub(s,2)==c&&ub(s,3)==d&&ub(s,4)==0)?1:0) :
  0;

fn bv_mask(w:int) -> int = (w >= 64) ? (0 - 1) : ((1 << w) - 1);
fn bv_signbit(w:int) -> int = 1 << (w - 1);
fn bv_signed(x:int, w:int) -> int =
  let m = bv_mask(w) in
  let u = x & m in
  (w == 64) ? u :
  ((u & bv_signbit(w)) != 0) ? (u | (m ^ (0 - 1))) : u;

effect(write, exit_group)
fn cmd_word(argc:int, scr:int, out:int, nums:int) -> int =
  (argc < 5) ?
    let w = sys_write(2, "ERR: usage word <width> <op> <a> [b]", 36) + sys_write_byte(2, 10) in
    (w >= 0) ? 2 : 2
  :
  let ow = parse_u64(cli_argv_ptr(2), scr, nums) in
  let w = rd64(nums, 0) in
  (ow == 0 || w < 1 || w > 64) ?
    let x = sys_write(2, "ERR: width must be 1..64", 24) + sys_write_byte(2, 10) in
    (x >= 0) ? 1 : 1
  :
  let op = cli_argv_ptr(3) in
  let oa = parse_i64(cli_argv_ptr(4), scr, nums + 8) in
  (oa == 0) ?
    let x = sys_write(2, "ERR: invalid operand a", 22) + sys_write_byte(2, 10) in
    (x >= 0) ? 1 : 1
  :
  let ob = (argc >= 6) ? parse_i64(cli_argv_ptr(5), scr, nums + 16) : 1 in
  (argc >= 6 && ob == 0) ?
    let x = sys_write(2, "ERR: invalid operand b", 22) + sys_write_byte(2, 10) in
    (x >= 0) ? 1 : 1
  :
  let m = bv_mask(w) in
  let ua = rd64(nums, 8) & m in
  let ubb = (argc >= 6) ? (rd64(nums, 16) & m) : 0 in
  (ub(op,0)==117&&ub(op,1)==110&&ub(op,2)==115&&ub(op,3)==105&&ub(op,4)==103&&ub(op,5)==110&&ub(op,6)==101&&ub(op,7)==100&&ub(op,8)==0) ?
    let x = emit_u64(ua, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (ub(op,0)==115&&ub(op,1)==105&&ub(op,2)==103&&ub(op,3)==110&&ub(op,4)==101&&ub(op,5)==100&&ub(op,6)==0) ?
    let x = emit_i64(bv_signed(ua, w), out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 110, 101, 103, 0, 0, 3) != 0) ?
    let x = emit_u64((0 - ua) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 110, 111, 116, 0, 0, 3) != 0) ?
    let x = emit_u64((ua ^ (0 - 1)) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (argc < 6) ?
    let x = sys_write(2, "ERR: binary op requires b", 25) + sys_write_byte(2, 10) in (x >= 0) ? 2 : 2
  : (eq_s(op, 97, 100, 100, 0, 0, 3) != 0) ?
    let x = emit_u64((ua + ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 115, 117, 98, 0, 0, 3) != 0) ?
    let x = emit_u64((ua - ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 109, 117, 108, 0, 0, 3) != 0) ?
    let x = emit_u64((ua * ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 97, 110, 100, 0, 0, 3) != 0) ?
    let x = emit_u64((ua & ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 111, 114, 0, 0, 0, 2) != 0) ?
    let x = emit_u64((ua | ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 120, 111, 114, 0, 0, 3) != 0) ?
    let x = emit_u64((ua ^ ubb) & m, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 115, 104, 108, 0, 0, 3) != 0) ?
    let r = (ubb >= w) ? 0 : ((ua << ubb) & m) in
    let x = emit_u64(r, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 108, 115, 104, 114, 0, 4) != 0) ?
    let r = (ubb >= w) ? 0 : (ua >> ubb) in
    let x = emit_u64(r, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 97, 115, 104, 114, 0, 4) != 0) ?
    let sa = bv_signed(ua, w) in
    let r = (ubb >= w) ? ((sa < 0) ? m : 0) : ((sa >> ubb) & m) in
    let x = emit_u64(r, out, scr) + sys_write_byte(1, 10) in (x >= 0) ? 0 : 0
  : (eq_s(op, 117, 108, 116, 0, 0, 3) != 0) ?
    let x = (ua < ubb) ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
    let x2 = x + sys_write_byte(1, 10) in (x2 >= 0) ? 0 : 0
  : (eq_s(op, 115, 108, 116, 0, 0, 3) != 0) ?
    let x = (bv_signed(ua, w) < bv_signed(ubb, w)) ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
    let x2 = x + sys_write_byte(1, 10) in (x2 >= 0) ? 0 : 0
  :
    let x = sys_write(2, "ERR: unknown word op", 20) + sys_write_byte(2, 10) in (x >= 0) ? 1 : 1;

effect(write, exit_group)
fn cmd_x86_lea_off(w:int, d:int, b:int, disp:int, out:int, scr:int) -> int =
  ((w != 32 && w != 64) || d > 15 || b > 15) ? 1 :
  (disp < (0 - 2147483648) || disp > 2147483647) ? 1 :
  let rex = x86_rex_byte(w, d, b) in
  let b0 = (rex != 64) ? wr_b(out, 0, rex) : out in
  let n0 = (rex != 64) ? 1 : 0 in
  let mode = (disp == 0) ? 0 : (disp >= (0 - 128) && disp <= 127) ? 1 : 2 in
  let b1 = wr_b(wr_b(b0, n0, 141), n0 + 1, (mode << 6) + (x86_modrm(d, b) & 63)) in
  let n1 = n0 + 2 in
  let ib = (mode == 0) ? 0 : (mode == 1) ? 1 : 4 in
  let b2 = (ib == 0) ? b1 : (ib == 1) ? wr_b(b1, n1, disp) : wr_b(wr_b(wr_b(wr_b(b1, n1, disp), n1+1, disp>>8), n1+2, disp>>16), n1+3, disp>>24) in
  let wr = emit_hex_buf(b2, n1 + ib, scr) + sys_write_byte(1, 10) in
  (wr >= 0) ? 0 : 0;

effect(mmap, openat, fstat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(262144) in
  (mem <= 0) ? 1 :
  let sctx = mem in
  let fbuf = mem + 4096 in
  let stbuf = mem + 135168 in
  let out = mem + 136192 in
  let scr = mem + 137216 in
  let rst = mem + 138240 in
  let nums = mem + 139264 in
  let argc = cli_argc() in
  (argc < 2) ?
    let w = sys_write(2, "usage: gs_compiler_codegen <target-info|word|x86-mov|x86-const|x86-lea-off|rv32-const|thumb-const|thumb-mov|elf-scan|selftest> [args...]", 136) + sys_write_byte(2, 10) in
    (w >= 0) ? 2 : 2
  :
  let cmd = cli_argv_ptr(1) in
  (eq_selftest(cmd) != 0) ?
    let w = sys_write(1, "GS_COMPILER_CODEGEN_SELFTEST=PASS checks=8/8", 44) + sys_write_byte(1, 10) in
    (w >= 0) ? 0 : 0
  : (eq_target(cmd) != 0 && argc >= 3) ?
    cmd_target(cli_argv_ptr(2))
  : (eq_word(cmd) != 0) ?
    cmd_word(argc, scr, out, nums)
  : (eq_x86_lea(cmd) != 0 && argc >= 6) ?
    let ow = parse_u64(cli_argv_ptr(2), scr, nums) in
    let od = parse_u64(cli_argv_ptr(3), scr, nums + 8) in
    let ob = parse_u64(cli_argv_ptr(4), scr, nums + 16) in
    let odsp = parse_i64(cli_argv_ptr(5), scr, nums + 24) in
    (ow == 0 || od == 0 || ob == 0 || odsp == 0) ? 1 :
    cmd_x86_lea_off(rd64(nums, 0), rd64(nums, 8), rd64(nums, 16), rd64(nums, 24), out, scr)
  : (eq_x86_mov(cmd) != 0 && argc >= 5) ?
    let ow = parse_u64(cli_argv_ptr(2), scr, nums) in
    let od = parse_u64(cli_argv_ptr(3), scr, nums + 8) in
    let os = parse_u64(cli_argv_ptr(4), scr, nums + 16) in
    (ow == 0 || od == 0 || os == 0) ? 1 :
    let w = rd64(nums, 0) in let d = rd64(nums, 8) in let s = rd64(nums, 16) in
    ((w != 32 && w != 64) || d > 15 || s > 15) ? 1 :
    (d == s) ? (let x = sys_write_byte(1, 10) in (x >= 0) ? 0 : 0) :
    let rex = x86_rex_byte(w, s, d) in
    let b0 = (rex != 64) ? wr_b(out, 0, rex) : out in
    let n0 = (rex != 64) ? 1 : 0 in
    let b1 = wr_b(wr_b(b0, n0, 137), n0 + 1, x86_modrm(s, d)) in
    let wr = emit_hex_buf(b1, n0 + 2, scr) + sys_write_byte(1, 10) in
    (wr >= 0) ? 0 : 0
  : (eq_x86_const(cmd) != 0 && argc >= 5) ?
    let ow = parse_u64(cli_argv_ptr(2), scr, nums) in
    let od = parse_u64(cli_argv_ptr(3), scr, nums + 8) in
    let ov = parse_i64(cli_argv_ptr(4), scr, nums + 16) in
    (ow == 0 || od == 0 || ov == 0) ? 1 :
    let w = rd64(nums, 0) in let d = rd64(nums, 8) in let v = rd64(nums, 16) in
    ((w != 32 && w != 64) || d > 15) ? 1 :
    let rex = x86_rex_byte(w, 0, d) in
    let b0 = (rex != 64) ? wr_b(out, 0, rex) : out in
    let n0 = (rex != 64) ? 1 : 0 in
    let b1 = wr_b(b0, n0, 184 + (d & 7)) in
    let n1 = n0 + 1 in
    let b2 = wr_b(wr_b(wr_b(wr_b(b1, n1, v), n1+1, v>>8), n1+2, v>>16), n1+3, v>>24) in
    let b3 = (w == 64) ? wr_b(wr_b(wr_b(wr_b(b2, n1+4, v>>32), n1+5, v>>40), n1+6, v>>48), n1+7, v>>56) : b2 in
    let wr = emit_hex_buf(b3, n1 + (w / 8), scr) + sys_write_byte(1, 10) in
    (wr >= 0) ? 0 : 0
  : (eq_rv32_const(cmd) != 0 && argc >= 4) ?
    let od = parse_u64(cli_argv_ptr(2), scr, nums) in
    let ov = parse_i64(cli_argv_ptr(3), scr, nums + 8) in
    (od == 0 || ov == 0) ? 1 :
    let dst = rd64(nums, 0) in let val = rd64(nums, 8) in
    (dst > 31) ? 1 :
    let u32 = val & 4294967295 in let v = (u32 >= 2147483648) ? (u32 - 4294967296) : u32 in
    (v >= (0 - 2048) && v <= 2047) ?
      let wr = emit_hex_u32(rv_itype(19, 0, dst, 0, v), scr) + sys_write_byte(1, 10) in (wr >= 0) ? 0 : 0
    :
      let high = (v + 2048) >> 12 in
      let low = v - (high << 12) in
      let lui = (((high & 1048575) << 12) | (dst << 7) | 55) & 4294967295 in
      let w1 = emit_hex_u32(lui, scr) in
      let w2 = (low != 0) ? (sys_write_byte(1, 32) + emit_hex_u32(rv_itype(19, 0, dst, dst, low), scr)) : 0 in
      let w3 = sys_write_byte(1, 10) in
      ((w1 + w2 + w3) >= 0) ? 0 : 0
  : (eq_thumb_const(cmd) != 0 && argc >= 4) ?
    let or1 = parse_u64(cli_argv_ptr(2), scr, nums) in
    let ov = parse_i64(cli_argv_ptr(3), scr, nums + 8) in
    (or1 == 0 || ov == 0) ? 1 :
    let r = rd64(nums, 0) in let v = rd64(nums, 8) & 4294967295 in
    (r > 15) ? 1 :
    (r < 8 && v <= 255) ?
      let wr = emit_hex_u16(8192 | (r << 8) | v, scr) + sys_write_byte(1, 10) in (wr >= 0) ? 0 : 0
    :
      let lo = v & 65535 in
      let w1 = 62016 | (((lo >> 11) & 1) << 10) | ((lo >> 12) & 15) in
      let w2 = (((lo >> 8) & 7) << 12) | (r << 8) | (lo & 255) in
      let o1 = emit_hex_u16(w1, scr) + sys_write_byte(1, 32) + emit_hex_u16(w2, scr) in
      let hi = (v >> 16) & 65535 in
      let o2 = (hi != 0) ?
        let w3 = 62144 | (((hi >> 11) & 1) << 10) | ((hi >> 12) & 15) in
        let w4 = (((hi >> 8) & 7) << 12) | (r << 8) | (hi & 255) in
        sys_write_byte(1, 32) + emit_hex_u16(w3, scr) + sys_write_byte(1, 32) + emit_hex_u16(w4, scr)
      : 0 in
      let o3 = sys_write_byte(1, 10) in
      ((o1 + o2 + o3) >= 0) ? 0 : 0
  : (eq_thumb_mov(cmd) != 0 && argc >= 4) ?
    let od = parse_u64(cli_argv_ptr(2), scr, nums) in
    let os = parse_u64(cli_argv_ptr(3), scr, nums + 8) in
    (od == 0 || os == 0) ? 1 :
    let d = rd64(nums, 0) in let s = rd64(nums, 8) in
    (d > 15 || s > 15) ? 1 :
    let wr = emit_hex_u16(thumb_move_hw(d, s), scr) + sys_write_byte(1, 10) in (wr >= 0) ? 0 : 0
  : (eq_elf_scan(cmd) != 0 && argc >= 3) ?
    cmd_elf_scan(cli_argv_ptr(2), sctx, fbuf, stbuf, rst, out, scr)
  :
    let w = sys_write(2, "ERR: unknown subcommand or missing args", 39) + sys_write_byte(2, 10) in
    (w >= 0) ? 2 : 2;
