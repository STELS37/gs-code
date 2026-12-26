effect(mmap)
fn wr_u32(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  z3 != 999999999 ? 0 : 0;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let z0 = wr_u32(b, off, v & 4294967295) in
  let z1 = wr_u32(b, off + 4, (v >> 32) & 4294967295) in
  (z0 + z1) * 0;

effect(mmap)
fn lit_a(b:int) -> int = wr_u32(b, 66000, 542393671) + wr_u32(b, 66004, 1818326831) + wr_u32(b, 66008, 796157292) + wr_u32(b, 66012, 1634492770) + wr_u32(b, 66016, 543515502) + wr_u32(b, 66020, 1347703880) + wr_u32(b, 66024, 808333615) + wr_u32(b, 66028, 1866992141) + wr_u32(b, 66032, 540701811) + wr_u32(b, 66036, 775369265) + wr_u32(b, 66040, 774909488) + wr_u32(b, 66044, 1124732209) + wr_u32(b, 66048, 1701736047) + wr_u32(b, 66052, 1869182051) + wr_u32(b, 66056, 1663056494) + wr_u32(b, 66060, 1702063980) + wr_u32(b, 66064, 168626701) + wr_u32(b, 68000, 1279869254) + wr_u32(b, 68004, 1381123360) + wr_u32(b, 68008, 1196573023) + wr_u32(b, 68012, 1965046339) + wr_u32(b, 68016, 1701273971) + wr_u32(b, 68020, 1936138298) + wr_u32(b, 68024, 1953785951) + wr_u32(b, 68028, 1919311728) + wr_u32(b, 68032, 1702129263) + wr_u32(b, 68036, 1868522606) + wr_u32(b, 68040, 1919251298) + wr_u32(b, 68044, 779249014) + wr_u32(b, 68048, 543583333) + wr_u32(b, 68052, 1919905852) + wr_u32(b, 68056, 671348) + wr_u32(b, 68100, 1279869254) + wr_u32(b, 68104, 1381123360) + wr_u32(b, 68108, 1145127519) + wr_u32(b, 68112, 1380929631) + wr_u32(b, 68116, 2644) + wr_u32(b, 68150, 1279869254) + wr_u32(b, 68154, 1381123360) + wr_u32(b, 68158, 1129272159) + wr_u32(b, 68162, 173294923) + wr_u32(b, 68200, 1279869254) + wr_u32(b, 68204, 1381123360) + wr_u32(b, 68208, 1313817439) + wr_u32(b, 68212, 1413694798) + wr_u32(b, 68216, 10) + wr_u32(b, 68250, 1279869254) + wr_u32(b, 68254, 1381123360) + wr_u32(b, 68258, 1313166175) + wr_u32(b, 68262, 2628) + wr_u32(b, 68300, 1763867483) + wr_u32(b, 68304, 574235236) + wr_u32(b, 68308, 761884769) + wr_u32(b, 68312, 1634492770) + wr_u32(b, 68316, 577069934) + wr_u32(b, 68320, 1970217516) + wr_u32(b, 68324, 1836016500) + wr_u32(b, 68328, 2067407461) + wr_u32(b, 68332, 1852402466) + wr_u32(b, 68336, 574235236) + wr_u32(b, 68340, 1869768820) + wr_u32(b, 68344, 573317751) + wr_u32(b, 68348, 1701667182) + wr_u32(b, 68352, 1159871010) + wr_u32(b, 68356, 1919906418) + wr_u32(b, 68360, 1830956066) + wr_u32(b, 68364, 1634956133) + wr_u32(b, 68368, 975332711) + wr_u32(b, 68372, 34) + wr_u32(b, 68400, 746421538) + wr_u32(b, 68404, 1684611707) + wr_u32(b, 68408, 1679964706) + wr_u32(b, 68412, 1819308905) + wr_u32(b, 68416, 1647147361) + wr_u32(b, 68420, 1851878497) + wr_u32(b, 68424, 740451683) + wr_u32(b, 68428, 1953853218) + wr_u32(b, 68432, 1701670755) + wr_u32(b, 68436, 578501154) + wr_u32(b, 68440, 1684957547) + wr_u32(b, 68444, 1948400162) + wr_u32(b, 68448, 2003792488) + wr_u32(b, 68452, 1847733282) + wr_u32(b, 68456, 577072481) + wr_u32(b, 68460, 1917133370) + wr_u32(b, 68464, 577924978) + wr_u32(b, 68468, 1701650988) + wr_u32(b, 68472, 1734439795) + wr_u32(b, 68476, 574235237) + wr_u32(b, 68500, 1568505122) + wr_u32(b, 68504, 10) + wr_u32(b, 68550, 1347703880) + wr_u32(b, 68554, 1902473760) + wr_u32(b, 68558, 1953719669) + wr_u32(b, 68562, 1767990816) + wr_u32(b, 68566, 6579564);

effect(mmap)
fn lit_b(b:int) -> int = wr_u32(b, 68600, 1718378829) + wr_u32(b, 68604, 1701671535) + wr_u32(b, 68608, 1414013028) + wr_u32(b, 68612, 1914720340) + wr_u32(b, 68616, 1869640549) + wr_u32(b, 68620, 6648686) + wr_u32(b, 68650, 1936943437) + wr_u32(b, 68654, 543649385) + wr_u32(b, 68658, 1634492770) + wr_u32(b, 68662, 543515502) + wr_u32(b, 68666, 1818585446) + wr_u32(b, 68670, 100) + wr_u32(b, 68700, 1718378829) + wr_u32(b, 68704, 1701671535) + wr_u32(b, 68708, 1633820772) + wr_u32(b, 68712, 1668178284) + wr_u32(b, 68716, 1768300645) + wr_u32(b, 68720, 6581349) + wr_u32(b, 68750, 1953525061) + wr_u32(b, 68754, 1633820793) + wr_u32(b, 68758, 1668178284) + wr_u32(b, 68762, 1635131493) + wr_u32(b, 68766, 6649196) + wr_u32(b, 68800, 1702129237) + wr_u32(b, 68804, 1852403058) + wr_u32(b, 68808, 1684370529) + wr_u32(b, 68812, 1818321440) + wr_u32(b, 68816, 1701015137) + wr_u32(b, 68820, 1920234272) + wr_u32(b, 68824, 6778473) + wr_u32(b, 68850, 1635151433) + wr_u32(b, 68854, 543451500) + wr_u32(b, 68858, 1634492770) + wr_u32(b, 68862, 543515502) + wr_u32(b, 68866, 1970037110) + wr_u32(b, 68870, 101) + wr_u32(b, 68900, 1763867483) + wr_u32(b, 68904, 574235236) + wr_u32(b, 68908, 761884769) + wr_u32(b, 68912, 1634492770) + wr_u32(b, 68916, 577069934) + wr_u32(b, 68920, 1970217516) + wr_u32(b, 68924, 1836016500) + wr_u32(b, 68928, 2067407461) + wr_u32(b, 68932, 1852402466) + wr_u32(b, 68936, 574235236) + wr_u32(b, 68940, 1970562418) + wr_u32(b, 68944, 740454002) + wr_u32(b, 68948, 1818326562) + wr_u32(b, 68952, 975332725) + wr_u32(b, 68956, 2037654139) + wr_u32(b, 68960, 975332720) + wr_u32(b, 68964, 1920234274) + wr_u32(b, 68968, 577203817) + wr_u32(b, 68972, 1635131948) + wr_u32(b, 68976, 577074540) + wr_u32(b, 68980, 8762) + wr_u32(b, 69020, 2105376034) + wr_u32(b, 69024, 1763867436) + wr_u32(b, 69028, 574235236) + wr_u32(b, 69032, 1886611812) + wr_u32(b, 69036, 762929516) + wr_u32(b, 69040, 1634492770) + wr_u32(b, 69044, 577069934) + wr_u32(b, 69048, 1970217516) + wr_u32(b, 69052, 1836016500) + wr_u32(b, 69056, 2067407461) + wr_u32(b, 69060, 1852402466) + wr_u32(b, 69064, 574235236) + wr_u32(b, 69068, 1970562418) + wr_u32(b, 69072, 740454002) + wr_u32(b, 69076, 1818326562) + wr_u32(b, 69080, 975332725) + wr_u32(b, 69084, 34) + wr_u32(b, 69120, 1763867483) + wr_u32(b, 69124, 574235236) + wr_u32(b, 69128, 761884769) + wr_u32(b, 69132, 1634492770) + wr_u32(b, 69136, 577069934) + wr_u32(b, 69140, 1970217516) + wr_u32(b, 69144, 1836016500) + wr_u32(b, 69148, 2067407461) + wr_u32(b, 69152, 1852402466) + wr_u32(b, 69156, 574235236) + wr_u32(b, 69160, 1970562418) + wr_u32(b, 69164, 740454002) + wr_u32(b, 69168, 1818326562) + wr_u32(b, 69172, 975332725) + wr_u32(b, 69176, 2037654139) + wr_u32(b, 69180, 975332720) + wr_u32(b, 69184, 1836412450) + wr_u32(b, 69188, 577922402) + wr_u32(b, 69192, 1635131948) + wr_u32(b, 69196, 577074540) + wr_u32(b, 69200, 58) + wr_u32(b, 69240, 746421629) + wr_u32(b, 69244, 1684611707) + wr_u32(b, 69248, 1679964706) + wr_u32(b, 69252, 1819308905) + wr_u32(b, 69256, 1647147361) + wr_u32(b, 69260, 1851878497) + wr_u32(b, 69264, 740451683) + wr_u32(b, 69268, 1953853218) + wr_u32(b, 69272, 1701670755) + wr_u32(b, 69276, 578501154) + wr_u32(b, 69280, 1684957547) + wr_u32(b, 69284, 1914845730) + wr_u32(b, 69288, 1920300133) + wr_u32(b, 69292, 573317742) + wr_u32(b, 69296, 1970037110) + wr_u32(b, 69300, 574235237) + wr_u32(b, 69340, 1568505122) + wr_u32(b, 69344, 10);

effect(mmap)
fn init_lits(b:int) -> int = lit_a(b) + lit_b(b);

effect(mmap)
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(mmap)
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

effect(mmap)
fn parse_port_step(b:int, step_i:int) -> int =
  rd64(b, 70032) != 0 ? b : (
    let i = rd64(b, 70000) in
    let c = cli_argv_byte(1, i) in
    c == 0 ? (let u = wr64(b, 70032, 1) in b + (u + step_i) * 0) : (
      (c < 48 || c > 57) ? (let u = wr64(b, 70032, 2) in b + u * 0) : (
        let nv = rd64(b, 70008) * 10 + (c - 48) in
        nv > 65535 ? (let u = wr64(b, 70032, 2) in b + u * 0) : (
          let u = wr64(b, 70008, nv) + wr64(b, 70000, i + 1) in
          b + u * 0
        )
      )
    )
  );

effect(net_tcp, read, mmap)
fn recv_step(b:int, step_i:int) -> int =
  rd64(b, 70032) != 0 ? b : (
    let fd = rd64(b, 70016) in
    let tot = rd64(b, 70024) in
    let rem = 65535 - tot in
    rem <= 0 ? (let u = wr64(b, 70032, 1) in b + (u + step_i) * 0) : (
      let n = sys_read(fd, b + tot, rem) in
      n <= 0 ? (let u = wr64(b, 70032, 1) in b + u * 0) : (
        let u = wr64(b, 70024, tot + n) in
        b + u * 0
      )
    )
  );

effect(mmap)
fn skip_ws_step(b:int, step_i:int) -> int =
  let base = rd64(b, 70040) in
  let blen = rd64(b, 70048) in
  let p = rd64(b, 70064) in
  (p < blen && is_ws(buf_byte(b, base + p)) == 1)
    ? (let u = wr64(b, 70064, p + 1) in b + (u + step_i) * 0)
    : b;

effect(mmap)
fn skip_ws(b:int, base:int, blen:int, p:int) -> int =
  let z = wr64(b, 70040, base) + wr64(b, 70048, blen) + wr64(b, 70064, p) in
  let b1 = z != 999999999 ? iterate(skip_ws_step, blen - p, b) : b in
  rd64(b1, 70064);

effect(mmap)
fn skip_to_sp_step(b:int, step_i:int) -> int =
  let total = rd64(b, 70048) in
  let p = rd64(b, 70064) in
  (p < total && buf_byte(b, p) != 32)
    ? (let u = wr64(b, 70064, p + 1) in b + (u + step_i) * 0)
    : b;

effect(mmap)
fn skip_sp_step(b:int, step_i:int) -> int =
  let total = rd64(b, 70048) in
  let p = rd64(b, 70064) in
  (p < total && buf_byte(b, p) == 32)
    ? (let u = wr64(b, 70064, p + 1) in b + (u + step_i) * 0)
    : b;

effect(mmap)
fn scan_quote_step(b:int, step_i:int) -> int =
  let base = rd64(b, 70040) in
  let blen = rd64(b, 70048) in
  let p = rd64(b, 70064) in
  (p < blen && buf_byte(b, base + p) != 34)
    ? (let u = wr64(b, 70064, p + 1) in b + (u + step_i) * 0)
    : b;

effect(mmap)
fn scan_digits_step(b:int, step_i:int) -> int =
  let base = rd64(b, 70040) in
  let blen = rd64(b, 70048) in
  let p = rd64(b, 70064) in
  (p < blen && is_digit(buf_byte(b, base + p)) == 1)
    ? (let u = wr64(b, 70064, p + 1) in b + (u + step_i) * 0)
    : b;

effect(mmap)
fn find_hsep_step(b:int, step_i:int) -> int =
  rd64(b, 70056) >= 0 ? b : (
    let i = rd64(b, 70000) in
    let total = rd64(b, 70048) in
    i + 4 > total ? b : (
      let m = (buf_byte(b, i) == 13 && buf_byte(b, i + 1) == 10 && buf_byte(b, i + 2) == 13 && buf_byte(b, i + 3) == 10) ? 1 : 0 in
      m == 1 ? (let u = wr64(b, 70056, i) in b + (u + step_i) * 0) : (let u = wr64(b, 70000, i + 1) in b + u * 0)
    )
  );

effect(mmap)
fn find_hsep(b:int, total:int) -> int =
  let z = wr64(b, 70000, 0) + wr64(b, 70048, total) + wr64(b, 70056, -1) in
  let b1 = z != 999999999 ? iterate(find_hsep_step, total, b) : b in
  rd64(b1, 70056);

effect(mmap)
fn find_bal_step(b:int, step_i:int) -> int =
  rd64(b, 70056) >= 0 ? b : (
    let i = rd64(b, 70000) in
    let base = rd64(b, 70040) in
    let blen = rd64(b, 70048) in
    i + 9 > blen ? b : (
      let p = base + i in
      let m = (
        buf_byte(b, p) == 34 &&
        buf_byte(b, p + 1) == 98 &&
        buf_byte(b, p + 2) == 97 &&
        buf_byte(b, p + 3) == 108 &&
        buf_byte(b, p + 4) == 97 &&
        buf_byte(b, p + 5) == 110 &&
        buf_byte(b, p + 6) == 99 &&
        buf_byte(b, p + 7) == 101 &&
        buf_byte(b, p + 8) == 34
      ) ? 1 : 0 in
      m == 1 ? (let u = wr64(b, 70056, i) in b + (u + step_i) * 0) : (let u = wr64(b, 70000, i + 1) in b + u * 0)
    )
  );

effect(mmap)
fn find_bal(b:int, body:int, blen:int) -> int =
  let z = wr64(b, 70000, 0) + wr64(b, 70040, body) + wr64(b, 70048, blen) + wr64(b, 70056, -1) in
  let b1 = z != 999999999 ? iterate(find_bal_step, blen, b) : b in
  rd64(b1, 70056);

effect(mmap)
fn parse_status(b:int, total:int) -> int =
  total < 12 ? -1 : (
    (buf_byte(b, 0) == 72 && buf_byte(b, 1) == 84 && buf_byte(b, 2) == 84 && buf_byte(b, 3) == 80 && buf_byte(b, 4) == 47) ? (
      let z = wr64(b, 70048, total) + wr64(b, 70064, 5) in
      let b1 = z != 999999999 ? iterate(skip_to_sp_step, 64, b) : b in
      let b2 = iterate(skip_sp_step, 64, b1) in
      let i2 = rd64(b2, 70064) in
      i2 + 3 > total ? -1 : (
        let d0 = buf_byte(b2, i2) in
        let d1 = buf_byte(b2, i2 + 1) in
        let d2 = buf_byte(b2, i2 + 2) in
        (is_digit(d0) == 1 && is_digit(d1) == 1 && is_digit(d2) == 1)
          ? (d0 - 48) * 100 + (d1 - 48) * 10 + (d2 - 48)
          : -1
      )
    ) : -1
  );

effect(write, mmap)
fn emit_throw(b:int, moff:int, mlen:int) -> int =
  let a = sys_write(1, b + 68300, 73) in
  let c = sys_write(1, b + moff, mlen) in
  let d = sys_write(1, b + 68400, 80) in
  let e = sys_write(1, b + moff, mlen) in
  let f = sys_write(1, b + 68500, 5) in
  (a + c + d + e + f) * 0;

effect(write, mmap)
fn emit_str_val(b:int, base:int, vs:int, vl:int) -> int =
  let a = sys_write(1, b + 68900, 82) in
  let c = sys_write(1, b + base + vs, vl) in
  let d = sys_write(1, b + 69020, 65) in
  let e = sys_write(1, b + base + vs, vl) in
  let f = sys_write(1, b + 69340, 5) in
  (a + c + d + e + f) * 0;

effect(write, mmap)
fn emit_num_val(b:int, base:int, vs:int, vl:int) -> int =
  let a = sys_write(1, b + 69120, 81) in
  let c = sys_write(1, b + base + vs, vl) in
  let d = sys_write(1, b + 69240, 64) in
  let e = sys_write(1, b + base + vs, vl) in
  let f = sys_write(1, b + 69340, 5) in
  (a + c + d + e + f) * 0;

effect(write, mmap)
fn handle_body(b:int, body:int, blen:int) -> int =
  let bidx = find_bal(b, body, blen) in
  bidx < 0 ? emit_throw(b, 68650, 21) : (
    let p1 = skip_ws(b, body, blen, bidx + 9) in
    (p1 >= blen || buf_byte(b, body + p1) != 58) ? emit_throw(b, 68700, 23) : (
      let p2 = skip_ws(b, body, blen, p1 + 1) in
      p2 >= blen ? emit_throw(b, 68750, 19) : (
        buf_byte(b, body + p2) == 34 ? (
          let vs = p2 + 1 in
          let z = wr64(b, 70040, body) + wr64(b, 70048, blen) + wr64(b, 70064, vs) in
          let b1 = z != 999999999 ? iterate(scan_quote_step, blen - vs, b) : b in
          let pe = rd64(b1, 70064) in
          pe >= blen ? emit_throw(b1, 68800, 27) : emit_str_val(b1, body, vs, pe - vs)
        ) : (
          let vs = p2 in
          let ds = buf_byte(b, body + p2) == 45 ? p2 + 1 : p2 in
          let z = wr64(b, 70040, body) + wr64(b, 70048, blen) + wr64(b, 70064, ds) in
          let b1 = z != 999999999 ? iterate(scan_digits_step, blen - ds, b) : b in
          let pe = rd64(b1, 70064) in
          pe == ds ? emit_throw(b1, 68850, 21) : emit_num_val(b1, body, vs, pe - vs)
        )
      )
    )
  );

effect(write, mmap)
fn handle_response(b:int, total:int) -> int =
  let st = parse_status(b, total) in
  st != 200 ? emit_throw(b, 68550, 19) : (
    let hsep = find_hsep(b, total) in
    hsep < 0 ? emit_throw(b, 68600, 23) : (
      let body = hsep + 4 in
      let blen = total - body in
      handle_body(b, body, blen)
    )
  );

effect(net_tcp, read, write, close, mmap)
fn run_http(b:int, port:int) -> int =
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? (let w = sys_write(2, b + 68150, 16) in 3 + w * 0) : (
    let s0 = buf_set_byte(b, 65536, 2) in
    let s1 = buf_set_byte(b, 65537, 0) in
    let s2 = buf_set_byte(b, 65538, (port >> 8) & 255) in
    let s3 = buf_set_byte(b, 65539, port & 255) in
    let s4 = buf_set_byte(b, 65540, 127) in
    let s5 = buf_set_byte(b, 65541, 0) in
    let s6 = buf_set_byte(b, 65542, 0) in
    let s7 = buf_set_byte(b, 65543, 1) in
    let cz = wr64(b, 65544, 0) in
    let cr = sys_connect(fd, b + 65536 + (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7 + cz) * 0, 16) in
    cr < 0 ? (let c = sys_close(fd) in let w = sys_write(2, b + 68200, 17) in 3 + (c + w) * 0) : (
      let sr = sys_write(fd, b + 66000, 68) in
      sr != 68 ? (let c = sys_close(fd) in let w = sys_write(2, b + 68250, 14) in 3 + (c + w) * 0) : (
        let z = wr64(b, 70016, fd) + wr64(b, 70024, 0) + wr64(b, 70032, 0) in
        let b1 = z != 999999999 ? iterate(recv_step, 1024, b) : b in
        let total = rd64(b1, 70024) in
        let c = sys_close(fd) in
        let uz = buf_set_byte(b1, total, 0) in
        handle_response(b1, total + (c + uz) * 0)
      )
    )
  );

effect(net_tcp, read, write, close, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(131072) in
  let il = init_lits(b) in
  let ac = cli_argc() + il * 0 in
  ac != 2 ? (let w = sys_write(2, b + 68000, 59) in 2 + w * 0) : (
    cli_argv_byte(1, 0) == 0 ? (let w = sys_write(2, b + 68100, 18) in 2 + w * 0) : (
      let z = wr64(b, 70008, 0) + wr64(b, 70032, 0) in
      let b1 = z != 999999999 ? iterate(parse_port_step, 32, b) : b in
      let st = rd64(b1, 70032) in
      let port = rd64(b1, 70008) in
      (st == 2 || port < 1 || port > 65535) ? (let w = sys_write(2, b + 68100, 18) in 2 + w * 0) : run_http(b1, port)
    )
  );
