// tools/gs-canon/gs_a64_enc_common.gs
// Canonical shared AArch64 single-instruction encoders.

fn a64_add64_imm(rd:int, rn:int, imm:int) -> int = 2432696320 | ((imm & 4095) << 10) | (rn << 5) | rd;
fn a64_add_imm(rd:int, rn:int, imm:int) -> int = 285212672 | ((imm & 4095) << 10) | (rn << 5) | rd;
fn a64_adr(rd:int, boff:int) -> int = 268435456 | ((boff & 3) << 29) | (((boff >> 2) & 524287) << 5) | rd;
fn a64_bcond(cond:int, off:int) -> int = 1409286144 | ((off & 524287) << 5) | (cond & 15);
fn a64_bl(off:int) -> int = 2483027968 | (off & 67108863);
fn a64_cmp_imm(rn:int, imm:int) -> int = 1895825439 | ((imm & 4095) << 10) | (rn << 5);
fn a64_cmp_reg(rn:int, rm:int) -> int = 1795162143 | (rm << 16) | (rn << 5);
fn a64_eor_reg(rd:int, rn:int, rm:int) -> int = 1241513984 | (rm << 16) | (rn << 5) | rd;
fn a64_ldrb_imm(rt:int, rn:int, imm:int) -> int = 960495616 | ((imm & 4095) << 10) | (rn << 5) | rt;
fn a64_ldrb_reg(rt:int, rn:int, rm:int) -> int = 945842176 | (rm << 16) | (rn << 5) | rt;
fn a64_mov64_reg(rd:int, rm:int) -> int = 2852127712 | (rm << 16) | rd;
fn a64_movk1(rd:int, imm:int) -> int = 1923088384 | ((imm & 65535) << 5) | rd;
fn a64_movz(rd:int, imm:int) -> int = 1384120320 | ((imm & 65535) << 5) | rd;
fn a64_movz64(rd:int, imm:int) -> int = 3531603968 | ((imm & 65535) << 5) | rd;
fn a64_mul_reg(rd:int, rn:int, rm:int) -> int = 453016576 | (rm << 16) | (rn << 5) | rd;
fn a64_str_w_imm(rt:int, rn:int, imm:int) -> int = 3103784960 | (((imm >> 2) & 4095) << 10) | (rn << 5) | rt;
fn a64_strb_imm(rt:int, rn:int, imm:int) -> int = 956301312 | ((imm & 4095) << 10) | (rn << 5) | rt;
fn a64_sub64_imm(rd:int, rn:int, imm:int) -> int = 3506438144 | ((imm & 4095) << 10) | (rn << 5) | rd;

effect(openat,write,fsync,close) fn a64_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path,131649, 493) in
  (fd < 0) ? (0 - 1) : (let wr = sys_write(fd, buf, n) in let _fs = sys_fsync(fd) in let _cl = sys_close(fd) in ((wr == n) ? 0 : (0 - 2)) + ((_fs + _cl) & 0));

effect(mmap,openat,write,fsync,close) fn a64_write_file_mode(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 493) in
  (fd < 0) ? (0 - 1) :
  let wr = sys_write(fd, buf, n) in
  let _fs = sys_fsync(fd) in
  let _cl = sys_close(fd) in
  (wr == n && _fs == 0 && _cl == 0) ? 0 : (0 - 2);
