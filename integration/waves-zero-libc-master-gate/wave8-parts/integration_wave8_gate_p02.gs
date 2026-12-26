fn chk_33(sb:int) -> int =
  let _a = s_e33(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g33(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e34(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1982686582 | (1718186597 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1970482553 | (761623657 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869768058 | (1651076141 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1936142179 | (1919252063 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601791593 | (1953068403 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1868783461 | (1634890862 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1734308963 | (778400865 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (6712421 | (0 << 32))) in
  _w9 & 0;
effect(mmap) fn s_g34(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1982686582 | (1718186597 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1970482553 | (761623657 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869768058 | (1651076141 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1936142179 | (1919252063 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601791593 | (1953068403 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1868783461 | (1634890862 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1734308963 | (778400865 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (29543 | (0 << 32))) in
  _w9 & 0;
effect(mmap, fs_ro, read)
fn chk_34(sb:int) -> int =
  let _a = s_e34(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g34(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e35(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1868984174 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2003790956 | (1685414189 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731163241 | (1869504371 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1819045734 | (1633646447 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1953064053 | (1718379822 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (0 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g35(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1868984174 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2003790956 | (1685414189 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731163241 | (1869504371 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1819045734 | (1633646447 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1953064053 | (7563054 << 32))) in
  _w5 & 0;
effect(mmap, fs_ro, read)
fn chk_35(sb:int) -> int =
  let _a = s_e35(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g35(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e36(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761752432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (761883747 | (1731162983 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1802526579 | (1818451815 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1818570345 | (102 << 32))) in
  _w4 & 0;
effect(mmap) fn s_g36(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761752432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (761883747 | (1731162983 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1802526579 | (1818451815 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1936141929 | (0 << 32))) in
  _w4 & 0;
effect(mmap, fs_ro, read)
fn chk_36(sb:int) -> int =
  let _a = s_e36(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g36(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e37(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769104243 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (762541168 | (1869768058 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (796487725 | (1935635303 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1935631476 | (1767861605 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (2019910766 | (1718379822 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (0 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g37(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769104243 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (762541168 | (1869768058 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (796487725 | (1935635303 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1935631476 | (1767861605 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (2019910766 | (7563054 << 32))) in
  _w5 & 0;
effect(mmap, fs_ro, read)
fn chk_37(sb:int) -> int =
  let _a = s_e37(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g37(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e38(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1969448307 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2037672306 | (1685414189 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731032169 | (795178081 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2053075815 | (1601139301 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667393900 | (1667593055 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1952540511 | (1818570341 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (102 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g38(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1969448307 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2037672306 | (1685414189 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731032169 | (795178081 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2053075815 | (1601139301 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667393900 | (1667593055 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1952540511 | (1936141925 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (0 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_38(sb:int) -> int =
  let _a = s_e38(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g38(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e39(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1702128755 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634429043 | (1601398575 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702128755 | (1634429043 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1919252063 | (779708009 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (6712421 | (0 << 32))) in
  _w5 & 0;
effect(mmap) fn s_g39(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1702128755 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634429043 | (1601398575 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702128755 | (1634429043 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1919252063 | (779708009 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (29543 | (0 << 32))) in
  _w5 & 0;
effect(mmap, fs_ro, read)
fn chk_39(sb:int) -> int =
  let _a = s_e39(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g39(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e40(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761492083 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1869768058 | (762541101 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702125927 | (1668444975 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1919253087 | (1937006447 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952540511 | (1818570341 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (102 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g40(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761492083 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1869768058 | (762541101 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702125927 | (1668444975 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1919253087 | (1937006447 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952540511 | (1936141925 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (0 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_40(sb:int) -> int =
  let _a = s_e40(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g40(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e41(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1953719668 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1919902509 | (762541424 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702125927 | (1601398575 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1953719668 | (1919902559 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601402224 | (1702125927 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1718379822 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g41(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1953719668 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1919902509 | (762541424 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702125927 | (1601398575 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1953719668 | (1919902559 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601402224 | (1702125927 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (7563054 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_41(sb:int) -> int =
  let _a = s_e41(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g41(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e42(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1953719668 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1936354605 | (1919902509 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1634151781 | (1731159412 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1702125427 | (1834972275 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1650422634 | (1600484193 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1953068403 | (1818570341 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (102 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g42(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1953719668 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1936354605 | (1919902509 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1634151781 | (1731159412 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1702125427 | (1834972275 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1650422634 | (1600484193 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1953068403 | (1936141925 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (0 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_42(sb:int) -> int =
  let _a = s_e42(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g42(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e43(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769104758 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1882028390 | (1818439033 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1920299887 | (1936142181 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1953392991 | (1634887525 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1852795252 | (1919252063 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601791593 | (1701998435 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1718379822 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g43(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769104758 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1882028390 | (1818439033 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1920299887 | (1936142181 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1953392991 | (1634887525 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1852795252 | (1919252063 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601791593 | (1701998435 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (7563054 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_43(sb:int) -> int =
  let _a = s_e43(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g43(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e44(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1651076141 | (1868770659 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1852796269 | (1601398575 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1601465961 | (1600547941 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1768191329 | (1818570356 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (102 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g44(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1651076141 | (1868770659 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1852796269 | (1601398575 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1601465961 | (1600547941 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1768191329 | (1936141940 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (0 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_44(sb:int) -> int =
  let _a = s_e44(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g44(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e45(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685024301 | (1868836197 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919906915 | (796092205 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2053075815 | (1601139301 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701080942 | (1668244575 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (779251572 | (6712421 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g45(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685024301 | (1868836197 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919906915 | (796092205 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2053075815 | (1601139301 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701080942 | (1668244575 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (779251572 | (29543 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_45(sb:int) -> int =
  let _a = s_e45(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g45(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e46(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685024301 | (1701326181 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1952804210 | (1882022761 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718579058 | (1601398575 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1836213608 | (1667855461 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1869770847 | (1697539695 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (26220 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g46(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685024301 | (1701326181 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1952804210 | (1882022761 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718579058 | (1601398575 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1836213608 | (1667855461 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1869770847 | (1731094127 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (115 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_46(sb:int) -> int =
  let _a = s_e46(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g46(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn run_grp_0(sb:int) -> int =
  let _r0 = chk_0(sb) in
  _r0 != 0 ? _r0 :
  let _r1 = chk_1(sb + (_r0 & 0)) in
  _r1 != 0 ? _r1 :
  let _r2 = chk_2(sb + (_r1 & 0)) in
  _r2 != 0 ? _r2 :
  let _r3 = chk_3(sb + (_r2 & 0)) in
  _r3 != 0 ? _r3 :
  let _r4 = chk_4(sb + (_r3 & 0)) in
  _r4 != 0 ? _r4 :
  let _r5 = chk_5(sb + (_r4 & 0)) in
  _r5 != 0 ? _r5 :
  let _r6 = chk_6(sb + (_r5 & 0)) in
  _r6 != 0 ? _r6 :
  let _r7 = chk_7(sb + (_r6 & 0)) in
  _r7 != 0 ? _r7 :
  _r7 & 0;
effect(mmap, fs_ro, read)
fn run_grp_8(sb:int) -> int =
  let _r8 = chk_8(sb) in
  _r8 != 0 ? _r8 :
  let _r9 = chk_9(sb + (_r8 & 0)) in
  _r9 != 0 ? _r9 :
  let _r10 = chk_10(sb + (_r9 & 0)) in
  _r10 != 0 ? _r10 :
  let _r11 = chk_11(sb + (_r10 & 0)) in
  _r11 != 0 ? _r11 :
  let _r12 = chk_12(sb + (_r11 & 0)) in
  _r12 != 0 ? _r12 :
  let _r13 = chk_13(sb + (_r12 & 0)) in
  _r13 != 0 ? _r13 :
  let _r14 = chk_14(sb + (_r13 & 0)) in
  _r14 != 0 ? _r14 :
  let _r15 = chk_15(sb + (_r14 & 0)) in
  _r15 != 0 ? _r15 :
  _r15 & 0;
effect(mmap, fs_ro, read)
fn run_grp_16(sb:int) -> int =
  let _r16 = chk_16(sb) in
  _r16 != 0 ? _r16 :
  let _r17 = chk_17(sb + (_r16 & 0)) in
  _r17 != 0 ? _r17 :
  let _r18 = chk_18(sb + (_r17 & 0)) in
  _r18 != 0 ? _r18 :
  let _r19 = chk_19(sb + (_r18 & 0)) in
  _r19 != 0 ? _r19 :
  let _r20 = chk_20(sb + (_r19 & 0)) in
  _r20 != 0 ? _r20 :
  let _r21 = chk_21(sb + (_r20 & 0)) in
  _r21 != 0 ? _r21 :
  let _r22 = chk_22(sb + (_r21 & 0)) in
  _r22 != 0 ? _r22 :
  let _r23 = chk_23(sb + (_r22 & 0)) in
  _r23 != 0 ? _r23 :
  _r23 & 0;
effect(mmap, fs_ro, read)
fn run_grp_24(sb:int) -> int =
  let _r24 = chk_24(sb) in
  _r24 != 0 ? _r24 :
  let _r25 = chk_25(sb + (_r24 & 0)) in
  _r25 != 0 ? _r25 :
  let _r26 = chk_26(sb + (_r25 & 0)) in
  _r26 != 0 ? _r26 :
  let _r27 = chk_27(sb + (_r26 & 0)) in
  _r27 != 0 ? _r27 :
  let _r28 = chk_28(sb + (_r27 & 0)) in
  _r28 != 0 ? _r28 :
  let _r29 = chk_29(sb + (_r28 & 0)) in
  _r29 != 0 ? _r29 :
  let _r30 = chk_30(sb + (_r29 & 0)) in
  _r30 != 0 ? _r30 :
  let _r31 = chk_31(sb + (_r30 & 0)) in
  _r31 != 0 ? _r31 :
  _r31 & 0;
effect(mmap, fs_ro, read)
fn run_grp_32(sb:int) -> int =
  let _r32 = chk_32(sb) in
  _r32 != 0 ? _r32 :
  let _r33 = chk_33(sb + (_r32 & 0)) in
  _r33 != 0 ? _r33 :
  let _r34 = chk_34(sb + (_r33 & 0)) in
  _r34 != 0 ? _r34 :
  let _r35 = chk_35(sb + (_r34 & 0)) in
  _r35 != 0 ? _r35 :
  let _r36 = chk_36(sb + (_r35 & 0)) in
  _r36 != 0 ? _r36 :
  let _r37 = chk_37(sb + (_r36 & 0)) in
  _r37 != 0 ? _r37 :
  let _r38 = chk_38(sb + (_r37 & 0)) in
  _r38 != 0 ? _r38 :
  let _r39 = chk_39(sb + (_r38 & 0)) in
  _r39 != 0 ? _r39 :
  _r39 & 0;
effect(mmap, fs_ro, read)
fn run_grp_40(sb:int) -> int =
  let _r40 = chk_40(sb) in
  _r40 != 0 ? _r40 :
  let _r41 = chk_41(sb + (_r40 & 0)) in
  _r41 != 0 ? _r41 :
  let _r42 = chk_42(sb + (_r41 & 0)) in
  _r42 != 0 ? _r42 :
  let _r43 = chk_43(sb + (_r42 & 0)) in
  _r43 != 0 ? _r43 :
  let _r44 = chk_44(sb + (_r43 & 0)) in
  _r44 != 0 ? _r44 :
  let _r45 = chk_45(sb + (_r44 & 0)) in
  _r45 != 0 ? _r45 :
  let _r46 = chk_46(sb + (_r45 & 0)) in
  _r46 != 0 ? _r46 :
  _r46 & 0;
effect(mmap, fs_ro, read)
fn run_all(sb:int) -> int =
  let _g0 = run_grp_0(sb) in
  _g0 != 0 ? _g0 :
  let _g1 = run_grp_8(sb + (_g0 & 0)) in
  _g1 != 0 ? _g1 :
  let _g2 = run_grp_16(sb + (_g1 & 0)) in
  _g2 != 0 ? _g2 :
  let _g3 = run_grp_24(sb + (_g2 & 0)) in
  _g3 != 0 ? _g3 :
  let _g4 = run_grp_32(sb + (_g3 & 0)) in
  _g4 != 0 ? _g4 :
  let _g5 = run_grp_40(sb + (_g4 & 0)) in
  _g5 != 0 ? _g5 :
  _g5 & 0;
effect(mmap, fs_ro, read, write)
fn run_main(mem:int) -> int =
  let _f = s_flag_st(mem + 0) in
  let sb = mem + (_f & 0) in
  let argc = count_argc(sb + 20480) in
  argc >= 2 ? (
    let a1 = argv_ptr(sb + 20480, 1) in
    c_streq(sb + 20480, a1, sb + 0) != 0 ? (
      let rc = run_all(sb) in
      rc != 0 ? (
        let _mf = s_msg_fail(sb + 64) in
        let _w = fx_write(2, sb + 64 + (_mf & 0), 16) in
        1 + (_w & 0)
      ) : (
        let _ms = s_msg_st(sb + 64) in
        let _w = fx_write(1, sb + 64 + (_ms & 0), 36) in
        _w & 0
      )
    ) : (
      let _mb = s_msg_bad(sb + 64) in
      let _w = fx_write(2, sb + 64 + (_mb & 0), 19) in
      2 + (_w & 0)
    )
  ) : (
    let rc = run_all(sb) in
    rc != 0 ? (
      let _mf = s_msg_fail(sb + 64) in
      let _w = fx_write(2, sb + 64 + (_mf & 0), 16) in
      1 + (_w & 0)
    ) : (
      let _mo = s_msg_ok(sb + 64) in
      let _w = fx_write(1, sb + 64 + (_mo & 0), 29) in
      _w & 0
    )
  );

effect(mmap, fs_ro, read, write)
fn main() -> int = run_main(sys_mmap_rw(32768));

