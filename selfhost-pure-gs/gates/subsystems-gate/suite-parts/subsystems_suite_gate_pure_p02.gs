fn write_target(idx:int, dst:int) -> int = (idx <= 37) ? ((idx <= 18) ? ((idx <= 9) ? ((idx <= 4) ? ((idx <= 2) ? ((idx <= 1) ? ((idx <= 0) ? (wt_0(dst)) : (wt_1(dst))) : (wt_2(dst))) : ((idx <= 3) ? (wt_3(dst)) : (wt_4(dst)))) : ((idx <= 7) ? ((idx <= 6) ? ((idx <= 5) ? (wt_5(dst)) : (wt_6(dst))) : (wt_7(dst))) : ((idx <= 8) ? (wt_8(dst)) : (wt_9(dst))))) : ((idx <= 14) ? ((idx <= 12) ? ((idx <= 11) ? ((idx <= 10) ? (wt_10(dst)) : (wt_11(dst))) : (wt_12(dst))) : ((idx <= 13) ? (wt_13(dst)) : (wt_14(dst)))) : ((idx <= 16) ? ((idx <= 15) ? (wt_15(dst)) : (wt_16(dst))) : ((idx <= 17) ? (wt_17(dst)) : (wt_18(dst)))))) : ((idx <= 28) ? ((idx <= 23) ? ((idx <= 21) ? ((idx <= 20) ? ((idx <= 19) ? (wt_19(dst)) : (wt_20(dst))) : (wt_21(dst))) : ((idx <= 22) ? (wt_22(dst)) : (wt_23(dst)))) : ((idx <= 26) ? ((idx <= 25) ? ((idx <= 24) ? (wt_24(dst)) : (wt_25(dst))) : (wt_26(dst))) : ((idx <= 27) ? (wt_27(dst)) : (wt_28(dst))))) : ((idx <= 33) ? ((idx <= 31) ? ((idx <= 30) ? ((idx <= 29) ? (wt_29(dst)) : (wt_30(dst))) : (wt_31(dst))) : ((idx <= 32) ? (wt_32(dst)) : (wt_33(dst)))) : ((idx <= 35) ? ((idx <= 34) ? (wt_34(dst)) : (wt_35(dst))) : ((idx <= 36) ? (wt_36(dst)) : (wt_37(dst))))))) : ((idx <= 56) ? ((idx <= 47) ? ((idx <= 42) ? ((idx <= 40) ? ((idx <= 39) ? ((idx <= 38) ? (wt_38(dst)) : (wt_39(dst))) : (wt_40(dst))) : ((idx <= 41) ? (wt_41(dst)) : (wt_42(dst)))) : ((idx <= 45) ? ((idx <= 44) ? ((idx <= 43) ? (wt_43(dst)) : (wt_44(dst))) : (wt_45(dst))) : ((idx <= 46) ? (wt_46(dst)) : (wt_47(dst))))) : ((idx <= 52) ? ((idx <= 50) ? ((idx <= 49) ? ((idx <= 48) ? (wt_48(dst)) : (wt_49(dst))) : (wt_50(dst))) : ((idx <= 51) ? (wt_51(dst)) : (wt_52(dst)))) : ((idx <= 54) ? ((idx <= 53) ? (wt_53(dst)) : (wt_54(dst))) : ((idx <= 55) ? (wt_55(dst)) : (wt_56(dst)))))) : ((idx <= 65) ? ((idx <= 61) ? ((idx <= 59) ? ((idx <= 58) ? ((idx <= 57) ? (wt_57(dst)) : (wt_58(dst))) : (wt_59(dst))) : ((idx <= 60) ? (wt_60(dst)) : (wt_61(dst)))) : ((idx <= 63) ? ((idx <= 62) ? (wt_62(dst)) : (wt_63(dst))) : ((idx <= 64) ? (wt_64(dst)) : (wt_65(dst))))) : ((idx <= 70) ? ((idx <= 68) ? ((idx <= 67) ? ((idx <= 66) ? (wt_66(dst)) : (wt_67(dst))) : (wt_68(dst))) : ((idx <= 69) ? (wt_69(dst)) : (wt_70(dst)))) : ((idx <= 72) ? ((idx <= 71) ? (wt_71(dst)) : (wt_72(dst))) : ((idx <= 73) ? (wt_73(dst)) : (wt_74(dst)))))));

// Flag comparisons
fn eq_flag_neg(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==115&&ub(s,3)==101&&ub(s,4)==108&&ub(s,5)==102&&ub(s,6)==45&&
   ub(s,7)==116&&ub(s,8)==101&&ub(s,9)==115&&ub(s,10)==116&&ub(s,11)==45&&
   ub(s,12)==110&&ub(s,13)==101&&ub(s,14)==103&&ub(s,15)==97&&ub(s,16)==116&&ub(s,17)==105&&ub(s,18)==118&&ub(s,19)==101&&ub(s,20)==0) ? 1 : 0;

fn eq_flag_check(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==99&&ub(s,3)==104&&ub(s,4)==101&&ub(s,5)==99&&ub(s,6)==107&&ub(s,7)==45&&
   ub(s,8)==102&&ub(s,9)==105&&ub(s,10)==108&&ub(s,11)==101&&ub(s,12)==0) ? 1 : 0;

fn eq_flag_json(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==106&&ub(s,3)==115&&ub(s,4)==111&&ub(s,5)==110&&ub(s,6)==0) ? 1 : 0;

fn eq_flag_root(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==114&&ub(s,3)==111&&ub(s,4)==111&&ub(s,5)==116&&ub(s,6)==0) ? 1 : 0;

// FIPS 180-4 SHA-256
// Uses selfhost-pure-gs/src-clusters/shared_sha256_pure.gs via --dep.
fn sha_cp_hex64_step(acc:int, i:int, sha:int) -> int =
  let _w = buf_set_byte(sha, 640 + i, buf_byte(sha, 240 + i)) in
  acc + (_w & 0);

fn sha256_hex(sha:int, src:int, slen:int) -> int =
  let _i = s256_init(sha) in
  let _u = s256_update(sha + (_i & 0), src, slen) in
  let _f = s256_final_hex(sha + (_u & 0)) in
  let _c = iterate(sha_cp_hex64_step, 64, 0, sha + (_f & 0)) in
  sha + (_c & 0);

// --- ELF64 zero-libc check ---
fn elf_ph_step(st:int, i:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let ptype = rd32(rd64(st, 0), rd64(st, 16) + i * rd64(st, 24)) in
  (ptype == 3) ? wr64(st, 32, 0 - 15) :
  (ptype == 2) ? wr64(st, 32, 0 - 16) : st;

fn elf_sh_step(st:int, i:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let shtype = rd32(rd64(st, 0), rd64(st, 16) + i * rd64(st, 24) + 4) in
  (shtype == 6) ? wr64(st, 32, 0 - 18) : st;

fn check_elf64_zero_libc(buf:int, len:int, scr:int) -> int =
  (len < 64) ? (0 - 10) :
  (ub(buf, 0) != 127 || ub(buf, 1) != 69 || ub(buf, 2) != 76 || ub(buf, 3) != 70) ? (0 - 11) :
  (ub(buf, 4) != 2 || ub(buf, 5) != 1) ? (0 - 12) :
  (rd16(buf, 18) != 62) ? (0 - 13) :
  let phoff = rd64(buf, 32) in
  let shoff = rd64(buf, 40) in
  let phentsize = rd16(buf, 54) in
  let phnum = rd16(buf, 56) in
  let shentsize = rd16(buf, 58) in
  let shnum = rd16(buf, 60) in
  (phentsize < 56 || phoff + phnum * phentsize > len) ? (0 - 14) :
  let prc = rd64(iterate(elf_ph_step, phnum, wr64(wr64(wr64(wr64(wr64(scr, 0, buf), 8, len), 16, phoff), 24, phentsize), 32, 0)), 32) in
  (prc != 0) ? prc :
  (shoff == 0 || shnum == 0) ? 0 :
  (shentsize < 64 || shoff + shnum * shentsize > len) ? (0 - 17) :
  rd64(iterate(elf_sh_step, shnum, wr64(wr64(wr64(wr64(wr64(scr, 0, buf), 8, len), 16, shoff), 24, shentsize), 32, 0)), 32);

// --- File read ---
effect(read)
fn rd_loop_step(st:int, i:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let got = rd64(st, 24) in let sz = rd64(st, 16) in
  (got >= sz) ? wr64(st, 32, 1) :
  let r = fx_read(rd64(st, 0), rd64(st, 8) + got, sz - got) in
  (r <= 0) ? wr64(wr64(st, 32, 1), 40, 0 - 1) : wr64(st, 24, got + r);

// Read file into buf with O_NOFOLLOW; returns size >= 0 or negative error
effect(openat, read, close)
fn read_manifest_file(path:int, mbuf:int, stbuf:int, rdst:int) -> int =
  (fx_lstat(path, stbuf) < 0) ? (0 - 21) :
  let mode = rd32(stbuf, 24) in
  ((mode & 61440) != 32768) ? (0 - 21) :
  let sz = rd64(stbuf, 48) in
  (sz <= 0 || sz >= 65536) ? (0 - 22) :
  let fd = fx_open_ro(path) in (fd < 0) ? (0 - 21) :
  let s0 = wr64(wr64(wr64(wr64(wr64(wr64(rdst, 0, fd), 8, mbuf), 16, sz), 24, 0), 32, 0), 40, 0) in
  let s1 = iterate(rd_loop_step, 1024, s0) in
  let cl = fx_close(fd) in
  (cl >= 0 && rd64(s1, 40) != 0) ? (0 - 22) : (rd64(s1, 24) != sz) ? (0 - 22) : sz;

// --- Manifest verification ---
fn find_slash_step(st:int, i:int) -> int =
  (rd64(st, 16) != 0) ? st :
  (ub(rd64(st, 0), i) == 47) ? wr64(wr64(st, 8, i), 16, 1) : st;

fn find_nl_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let p = rd64(st, 8) in let got = rd64(st, 16) in
  (p >= got) ? wr64(st, 24, 1) :
  (ub(rd64(st, 0), p) == 10) ? wr64(st, 24, 1) : wr64(st, 8, p + 1);

fn check_hex64_step(st:int, i:int) -> int =
  (rd64(st, 16) == 0) ? st :
  (is_hex(ub(rd64(st, 0), rd64(st, 8) + i)) == 0) ? wr64(st, 16, 0) : st;

fn mline_step(mst:int, iter_i:int) -> int =
  (rd64(mst, 48) != 0) ? mst :
  let pos = rd64(mst, 24) in
  let got = rd64(mst, 32) in
  (pos >= got) ? wr64(mst, 48, 1) :
  let mbuf = rd64(mst, 0) in
  let scr = rd64(mst, 56) in
  let nls = iterate(find_nl_step, got - pos + 1, wr64(wr64(wr64(wr64(scr, 0, mbuf), 8, pos), 16, got), 24, 0)) in
  let nl = rd64(nls, 8) in
  let raw_ll = nl - pos in
  let ll = (raw_ll > 0 && ub(mbuf, pos + raw_ll - 1) == 13) ? (raw_ll - 1) : raw_ll in
  let ok_hdr = (ll > 66 && ub(mbuf, pos + 64) == 32 && (ub(mbuf, pos + 65) == 32 || ub(mbuf, pos + 65) == 42)) ? 1 : 0 in
  let hex_ok = (ok_hdr != 0) ? rd64(iterate(check_hex64_step, 64, wr64(wr64(wr64(scr, 0, mbuf), 8, pos), 16, 1)), 16) : 0 in
  let matched = (hex_ok == 0) ? 0 :
    let n_off0 = pos + 66 in
    let n_len0 = ll - 66 in
    let strip = (n_len0 >= 2 && ub(mbuf, n_off0) == 46 && ub(mbuf, n_off0 + 1) == 47) ? 2 : 0 in
    let n_off = n_off0 + strip in
    let n_len = n_len0 - strip in
    let elen = rd64(mst, 16) in
    (n_len != elen) ? 0 : mem_eq(mbuf, n_off, rd64(mst, 8), 0, elen, scr) in
  let m1 = (matched != 0) ?
    let c = copy_bytes(rd64(mst, 64), 0, mbuf + pos, 64, scr) in
    (c >= 0) ? wr64(mst, 40, rd64(mst, 40) + 1) : wr64(mst, 40, rd64(mst, 40) + 1) : mst in
  wr64(m1, 24, nl + 1);

// mem layout (1,200,000 B):
// 0..1048575     : file_buf (1048576)
// 1048576..1114111: mbuf (65536)
// 1114112..1118207: out_buf (4096)
// 1118208..1118719: path_buf (512)
// 1118720..1119231: mpath_buf (512)
// 1119232..1119743: root_buf (512)
// 1119744..1120255: rel_buf (512)
// 1120256..1120767: first_fail_buf (512)
// 1120768..1121023: stbuf (256)
// 1121024..1121279: scr (256)
// 1121280..1121535: scr2 (256)
// 1121536..1121791: rdst (256)
// 1121792..1122047: mst (256)
// 1122048..1122303: exp_hex (256)
// 1122304..1122559: fake_elf (256)
// 1122560..1122815: ctx (256)
// 1122816..1126911: sha (4096)
// 1126912..1127167: val_tmp (256)
// 1127168..1127423: missing_buf (256)

effect(openat, read, close)
fn verify_subsys_manifest(mem:int, root:int, rootl:int, rel:int, rlen:int, flen:int) -> int =
  let scr = mem + 1121024 in
  let sls = iterate(find_slash_step, rlen, wr64(wr64(wr64(scr, 0, rel), 8, 0), 16, 0)) in
  let slash = rd64(sls, 8) in
  (slash == 0 || slash + 1 >= rlen) ? (0 - 24) :
  let entry = rel + slash + 1 in
  let elen = rlen - (slash + 1) in
  (rootl + 1 + slash + 1 + 10 + 1 > 512) ? (0 - 24) :
  let mpath = mem + 1118720 in
  let m1 = copy_bytes(mpath, 0, root, rootl, scr) in
  let add_sl = (rootl > 0 && ub(m1, rootl - 1) != 47) ? 1 : 0 in
  let m2 = (add_sl != 0) ? wr_b(m1, rootl, 47) : m1 in
  let p1 = rootl + add_sl in
  let m3 = copy_bytes(m2, p1, rel, slash, scr) in
  let m4 = wr_b(m3, p1 + slash, 47) in
  let p2 = wl_sums(m4, p1 + slash + 1) in
  let m5 = wr_b(m4, p2, 0) in
  let mbuf = mem + 1048576 in
  let got = (m5 >= 0) ? read_manifest_file(mpath, mbuf, mem + 1120768, mem + 1121536) : (0 - 21) in
  (got < 0) ? got :
  let mst = mem + 1121792 in
  let exp_hex = mem + 1122048 in
  let m0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(mst, 0, mbuf), 8, entry), 16, elen), 24, 0), 32, got), 40, 0), 48, 0), 56, scr), 64, exp_hex) in
  let mf = iterate(mline_step, 1024, m0) in
  let found = rd64(mf, 40) in
  (found != 1) ? (0 - 23) :
  let sha = mem + 1122816 in
  let sh_done = sha256_hex(sha, mem, flen) in
  (mem_eq(sh_done, 640, exp_hex, 0, 64, scr) != 0) ? 0 : (0 - 20);

effect(openat, read, close)
fn verify_one(mem:int, full_path:int, exp_size:int, exp_sha:int, root:int, rootl:int, rel:int, rlen:int) -> int =
  let stbuf = mem + 1120768 in
  (fx_lstat(full_path, stbuf) < 0) ? (0 - 1) :
  let st_mode = rd32(stbuf, 24) in
  let st_size = rd64(stbuf, 48) in
  ((st_mode & 61440) != 32768) ? (0 - 3) :
  ((st_mode & 73) == 0) ? (0 - 4) :
  (st_size <= 0 || st_size > 1048576) ? (0 - 5) :
  (exp_size != 0 && st_size != exp_size) ? (0 - 6) :
  let fd = fx_open_ro(full_path) in (fd < 0) ? (0 - 1) :
  let rdst = mem + 1121536 in
  let s0 = wr64(wr64(wr64(wr64(wr64(wr64(rdst, 0, fd), 8, mem), 16, st_size), 24, 0), 32, 0), 40, 0) in
  let s1 = iterate(rd_loop_step, 1024, s0) in
  let cl = fx_close(fd) in
  let got = rd64(s1, 24) in
  (cl >= 0 && got != st_size) ? (0 - 7) :
  let scr = mem + 1121024 in
  let ec = check_elf64_zero_libc(mem, got, scr) in
  (ec != 0) ? ec :
  (exp_sha != 0) ?
    let sh_done = sha256_hex(mem + 1122816, mem, got) in
    (mem_eq(sh_done, 640, exp_sha, 0, 64, scr) != 0) ? 0 : (0 - 20)
  : (root != 0) ?
    verify_subsys_manifest(mem, root, rootl, rel, rlen, got)
  : 0;

fn build_path(mem:int, root:int, rootl:int, rel:int, rlen:int) -> int =
  let pb = mem + 1118208 in
  let scr = mem + 1121024 in
  let p1 = copy_bytes(pb, 0, root, rootl, scr) in
  let add_sl = (rootl > 0 && ub(p1, rootl - 1) != 47) ? 1 : 0 in
  let p2 = (add_sl != 0) ? wr_b(p1, rootl, 47) : p1 in
  let p3 = copy_bytes(p2, rootl + add_sl, rel, rlen, scr) in
  let p4 = wr_b(p3, rootl + add_sl + rlen, 0) in
  (p4 >= 0) ? pb : pb;

fn zero_buf_step(b:int, i:int) -> int = wr_b(b, i, 0);

effect(openat, read, close)
fn run_neg_tests(mem:int) -> int =
  let scr = mem + 1121024 in
  let fake = mem + 1122304 in
  let gp0 = (check_elf64_zero_libc(fake, 0, scr) == (0 - 10)) ? 1 : 0 in
  let f1 = iterate(zero_buf_step, 120, fake) in
  let gp1 = gp0 + ((check_elf64_zero_libc(f1, 64, scr) == (0 - 11)) ? 1 : 0) in
  let f2 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(f1, 0, 127), 1, 69), 2, 76), 3, 70), 4, 1), 5, 1) in
  let gp2 = gp1 + ((check_elf64_zero_libc(f2, 64, scr) == (0 - 12)) ? 1 : 0) in
  let f3 = wr_b(wr_b(wr_b(f2, 4, 2), 18, 3), 19, 0) in
  let gp3 = gp2 + ((check_elf64_zero_libc(f3, 64, scr) == (0 - 13)) ? 1 : 0) in
  let f4 = iterate(zero_buf_step, 120, f3) in
  let f5 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(f4, 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 18, 62), 32, 64), 54, 56), 56, 1), 64, 3) in
  let gp4 = gp3 + ((check_elf64_zero_libc(f5, 120, scr) == (0 - 15)) ? 1 : 0) in
  let f6 = wr_b(f5, 64, 2) in
  let gp5 = gp4 + ((check_elf64_zero_libc(f6, 120, scr) == (0 - 16)) ? 1 : 0) in
  let mb = mem + 1127168 in
  let ml = wl_missing_elf(mb, 0) in
  let m0 = wr_b(mb, ml, 0) in
  let gp6 = gp5 + ((m0 >= 0 && verify_one(mem, mb, 0, 0, 0, 0, 0, 0) == (0 - 1)) ? 1 : 0) in
  let sh = sha256_hex(mem + 1122816, mem, 0) in
  let es = mem + 1122048 in
  let el = wl_empty_sha(es, 0) in
  let gp7 = gp6 + ((el == 64 && mem_eq(sh, 640, es, 0, 64, scr) != 0) ? 1 : 0) in
  gp7;

// ctx offsets: 0=mem, 8=root, 16=rootl, 24=passed, 32=failed, 40=first_err, 48=ff_len
effect(openat, read, close)
fn target_step(ctx:int, i:int) -> int =
  let mem = rd64(ctx, 0) in
  let root = rd64(ctx, 8) in
  let rootl = rd64(ctx, 16) in
  let rel = mem + 1119744 in
  let rlen = write_target(i, rel) in
  let fp = build_path(mem, root, rootl, rel, rlen) in
  let rc = verify_one(mem, fp, 0, 0, root, rootl, rel, rlen) in
  (rc == 0) ? wr64(ctx, 24, rd64(ctx, 24) + 1) :
  let c1 = wr64(ctx, 32, rd64(ctx, 32) + 1) in
  (rd64(c1, 40) != 0) ? c1 :
  let cp = copy_bytes(mem + 1120256, 0, rel, rlen, mem + 1121024) in
  let c2 = wr_b(mem + 1120256, rlen, 0) in
  (cp >= 0 && c2 >= 0) ? wr64(wr64(c1, 40, rc), 48, rlen) : c1;

// arg parse state: 0=argc, 8=unused, 16=skip, 24=json_mode, 32=root_ptr, 40=err
fn arg_step(st:int, i:int) -> int =
  (i == 0 || rd64(st, 40) != 0) ? st :
  (rd64(st, 16) != 0) ? wr64(st, 16, 0) :
  let argc = rd64(st, 0) in
  let a = cli_argv_ptr(i) in
  (eq_flag_json(a) != 0) ? wr64(st, 24, 1) :
  (eq_flag_root(a) != 0 && i + 1 < argc) ? wr64(wr64(st, 32, cli_argv_ptr(i + 1)), 16, 1) :
  wr64(st, 40, 1);

effect(mmap, openat, read, close, write, exit_group)
fn emit_err_args(mem:int) -> int =
  let o = mem + 1114112 in
  let n = wl_err_args(o, 0) in
  let w = sys_write(2, o, n) in
  (w >= 0) ? 2 : 2;

effect(mmap, openat, read, close, write, exit_group)
fn run_suite(mem:int, root_src:int, json_mode:int) -> int =
  let scr = mem + 1121024 in
  let root_buf = mem + 1119232 in
  let rlen = (root_src == 0) ? wl_default_root(root_buf, 0) : cstr_len(root_src, scr, 500) in
  let rb1 = (root_src == 0) ? wr_b(root_buf, rlen, 0) : copy_bytes(root_buf, 0, root_src, rlen, scr) in
  let rb2 = wr_b(rb1, rlen, 0) in
  let ctx = mem + 1122560 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx, 0, (rb2 >= 0) ? mem : mem), 8, root_buf), 16, rlen), 24, 0), 32, 0), 40, 0), 48, 0) in
  let cf = iterate(target_step, 75, c0) in
  let passed = rd64(cf, 24) in
  let failed = rd64(cf, 32) in
  let first_err = rd64(cf, 40) in
  let ff_len = rd64(cf, 48) in
  let gp = run_neg_tests(mem) in
  let gf = 8 - gp in
  let ok = (failed == 0 && gf == 0) ? 1 : 0 in
  let o = mem + 1114112 in
  let n = (json_mode != 0) ?
    let p1 = wl_j1(o, 0) in
    let p2 = (ok != 0) ? wl_pass(o, p1) : wl_fail(o, p1) in
    let p3 = wl_j2(o, p2) in
    let p4 = app_i64(o, p3, passed, scr) in
    let p5 = wl_j3(o, p4) in
    let p6 = app_i64(o, p5, gp, scr) in
    let p7 = wl_j4(o, p6) in
    let p8 = app_i64(o, p7, gp + gf, scr) in
    let p9 = wl_j5(o, p8) in
    let p10 = app_i64(o, p9, failed, scr) in
    (ok != 0) ? wl_jend_ok(o, p10) :
    let p11 = wl_j6(o, p10) in
    let p12 = app_i64(o, p11, first_err, scr) in
    let p13 = wl_j7(o, p12) in
    let cp = copy_bytes(o, p13, mem + 1120256, ff_len, scr) in
    (cp >= 0) ? wl_jend_fail(o, p13 + ff_len) : wl_jend_fail(o, p13 + ff_len)
  :
    let p1 = (ok != 0) ? wl_pass_hdr(o, 0) : wl_fail_hdr(o, 0) in
    let p2 = app_i64(o, p1, passed, scr) in
    let p3 = wr_b(o, p2, 47) in
    let p4 = (p3 >= 0) ? app_i64(o, p2 + 1, 75, scr) : p2 + 1 in
    let p5 = wl_sub_guards(o, p4) in
    let p6 = app_i64(o, p5, gp, scr) in
    let p7 = wr_b(o, p6, 47) in
    let p8 = (p7 >= 0) ? app_i64(o, p6 + 1, gp + gf, scr) : p6 + 1 in
    let p9 = wl_failed_kv(o, p8) in
    let p10 = app_i64(o, p9, failed, scr) in
    let p11 = (ok != 0) ? p10 :
      let q1 = wl_first_err(o, p10) in
      let q2 = app_i64(o, q1, first_err, scr) in
      let q3 = wl_first_fail(o, q2) in
      let cp = copy_bytes(o, q3, mem + 1120256, ff_len, scr) in
      (cp >= 0) ? (q3 + ff_len) : (q3 + ff_len) in
    let p12 = wr_b(o, p11, 10) in
    (p12 >= 0) ? (p11 + 1) : (p11 + 1) in
  let w = sys_write(1, o, n) in
  (w >= 0 && ok != 0) ? 0 : 1;

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(1200000) in
  (mem <= 0) ? 9 :
  let argc = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  let scr = mem + 1121024 in
  (argc == 2 && a1 != 0 && eq_flag_neg(a1) != 0) ?
    let gp = run_neg_tests(mem) in
    let ok = (gp == 8) ? 1 : 0 in
    let o = mem + 1114112 in
    let p1 = (ok != 0) ? wl_neg_pass(o, 0) : wl_neg_fail(o, 0) in
    let p2 = app_i64(o, p1, gp, scr) in
    let p3 = wr_b(o, p2, 10) in
    let w = (p3 >= 0) ? sys_write(1, o, p2 + 1) : 0 in
    (w >= 0 && ok != 0) ? 0 : 1
  : ((argc == 4 || argc == 5) && a1 != 0 && eq_flag_check(a1) != 0) ?
    let esz_buf = mem + 1126928 in
    (parse_u64(cli_argv_ptr(3), scr, esz_buf) == 0) ? 2 :
    let esz = rd64(esz_buf, 0) in
    let esha = (argc == 5) ? cli_argv_ptr(4) : 0 in
    let rc = verify_one(mem, cli_argv_ptr(2), esz, esha, 0, 0, 0, 0) in
    let o = mem + 1114112 in
    let p1 = wl_check_rc(o, 0) in
    let p2 = app_i64(o, p1, rc, scr) in
    let p3 = wr_b(o, p2, 10) in
    let w = (p3 >= 0) ? sys_write(1, o, p2 + 1) : 0 in
    (w >= 0 && rc == 0) ? 0 : 1
  :
    let ast = mem + 1126944 in
    let a0 = wr64(wr64(wr64(wr64(wr64(wr64(ast, 0, argc), 8, 0), 16, 0), 24, 0), 32, 0), 40, 0) in
    let af = (argc > 1) ? iterate(arg_step, argc, a0) : a0 in
    (rd64(af, 40) != 0) ? emit_err_args(mem) :
    run_suite(mem, rd64(af, 32), rd64(af, 24));
