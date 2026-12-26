fn lit_http_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 13281251946689640) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_https_pfx(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 13293591387731048) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 47) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_tool_0(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 28815375544710261) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 105) + buf_set_byte(b1, off + 15, 110) + buf_set_byte(b1, off + 16, 100) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_1(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 32474550241948789) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 121) + buf_set_byte(b1, off + 15, 110) + buf_set_byte(b1, off + 16, 99) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_2(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 31630125311816821) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 26854967686750837) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = put_u56(b2, off + 21, 28259014205730411) in
  let b3 = (_c3 & 0) + (b2) in
  let _c4 = buf_set_byte(b3, off + 28, 103) + buf_set_byte(b3, off + 29, 101) in
  let b4 = (_c4 & 0) + (b3) in
  b4;

effect(mmap)
fn lit_tool_3(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 27408000661156981) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 103) + buf_set_byte(b1, off + 15, 101) + buf_set_byte(b1, off + 16, 110) + buf_set_byte(b1, off + 17, 100) + buf_set_byte(b1, off + 18, 97) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_4(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 31911600288527477) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 117) + buf_set_byte(b1, off + 15, 97) + buf_set_byte(b1, off + 16, 108) + buf_set_byte(b1, off + 17, 105) + buf_set_byte(b1, off + 18, 116) + buf_set_byte(b1, off + 19, 121) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_5(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 27408000661156981) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 100) + buf_set_byte(b1, off + 15, 118) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 110) + buf_set_byte(b1, off + 18, 99) + buf_set_byte(b1, off + 19, 101) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_6(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 32193075265238133) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 29382740489368421) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_7(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 32193075265238133) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 108) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 116) + buf_set_byte(b1, off + 18, 101) + buf_set_byte(b1, off + 19, 100) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_8(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 27970950614578293) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 111) + buf_set_byte(b1, off + 15, 109) + buf_set_byte(b1, off + 16, 112) + buf_set_byte(b1, off + 17, 97) + buf_set_byte(b1, off + 18, 114) + buf_set_byte(b1, off + 19, 101) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_9(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 29659800474842229) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 110) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 101) + buf_set_byte(b1, off + 17, 110) + buf_set_byte(b1, off + 18, 116) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_10(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 27970950614578293) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 111) + buf_set_byte(b1, off + 15, 110) + buf_set_byte(b1, off + 16, 116) + buf_set_byte(b1, off + 17, 101) + buf_set_byte(b1, off + 18, 120) + buf_set_byte(b1, off + 19, 116) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_11(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 32193075265238133) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 118) + buf_set_byte(b1, off + 16, 105) + buf_set_byte(b1, off + 17, 101) + buf_set_byte(b1, off + 18, 119) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_12(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 32193075265238133) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 116) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 105) + buf_set_byte(b1, off + 18, 110) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_13(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 29096850521420917) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 116) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_14(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 31630125311816821) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 114) + buf_set_byte(b1, off + 15, 111) + buf_set_byte(b1, off + 16, 112) + buf_set_byte(b1, off + 17, 111) + buf_set_byte(b1, off + 18, 115) + buf_set_byte(b1, off + 19, 101) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_15(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 28533900567999605) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 28549272306020472) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = buf_set_byte(b2, off + 21, 110) + buf_set_byte(b2, off + 22, 116) in
  let b3 = (_c3 & 0) + (b2) in
  b3;

effect(mmap)
fn lit_tool_16(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 33318975172080757) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 101) + buf_set_byte(b1, off + 15, 114) + buf_set_byte(b1, off + 16, 105) + buf_set_byte(b1, off + 17, 102) + buf_set_byte(b1, off + 18, 121) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_17(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 31348650335106165) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 98) + buf_set_byte(b1, off + 15, 115) + buf_set_byte(b1, off + 16, 101) + buf_set_byte(b1, off + 17, 114) + buf_set_byte(b1, off + 18, 118) + buf_set_byte(b1, off + 19, 101) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_18(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 28533900567999605) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 120) + buf_set_byte(b1, off + 15, 112) + buf_set_byte(b1, off + 16, 111) + buf_set_byte(b1, off + 17, 114) + buf_set_byte(b1, off + 18, 116) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_19(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 29659800474842229) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 109) + buf_set_byte(b1, off + 15, 112) + buf_set_byte(b1, off + 16, 111) + buf_set_byte(b1, off + 17, 114) + buf_set_byte(b1, off + 18, 116) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_20(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 32756025218659445) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = buf_set_byte(b1, off + 14, 114) + buf_set_byte(b1, off + 15, 105) + buf_set_byte(b1, off + 16, 97) + buf_set_byte(b1, off + 17, 108) in
  let b2 = (_c2 & 0) + (b1) in
  b2;

effect(mmap)
fn lit_tool_21(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30521851782329191) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = put_u56(b0, off + 7, 27970950614578293) in
  let b1 = (_c1 & 0) + (b0) in
  let _c2 = put_u56(b1, off + 14, 33040777306467951) in
  let b2 = (_c2 & 0) + (b1) in
  let _c3 = buf_set_byte(b2, off + 21, 116) + buf_set_byte(b2, off + 22, 101) in
  let b3 = (_c3 & 0) + (b2) in
  b3;

effect(mmap)
fn lit_area_0(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 29099079475552620) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 101) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_area_1(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28548172761362275) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 114) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_area_2(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 112) + buf_set_byte(buf, off + 1, 114) + buf_set_byte(buf, off + 2, 111) + buf_set_byte(buf, off + 3, 111) + buf_set_byte(buf, off + 4, 102) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_area_3(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28549272340166002) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_area_4(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28542640877171827) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_area_5(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 97) + buf_set_byte(buf, off + 1, 103) + buf_set_byte(buf, off + 2, 101) + buf_set_byte(buf, off + 3, 110) + buf_set_byte(buf, off + 4, 116) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_area_6(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31647734510677609) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_area_7(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32778062763352933) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 109) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_area_8(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 111) + buf_set_byte(buf, off + 1, 116) + buf_set_byte(buf, off + 2, 104) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 114) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_kind_0(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27429995205849712) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 108) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_kind_1(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30787916450984560) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_kind_2(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30796712510519397) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 110) + buf_set_byte(b0, off + 9, 116) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_kind_3(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 108) + buf_set_byte(buf, off + 1, 105) + buf_set_byte(buf, off + 2, 110) + buf_set_byte(buf, off + 3, 107) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_kind_4(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27987404449740389) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 101) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_kind_5(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27433306441343599) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 111) + buf_set_byte(b0, off + 10, 110) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_kind_6(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31359671019860582) in
  let b0 = (_c0 & 0) + (buf) in
  let _c1 = buf_set_byte(b0, off + 7, 110) in
  let b1 = (_c1 & 0) + (b0) in
  b1;

effect(mmap)
fn lit_kind_7(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 116) + buf_set_byte(buf, off + 1, 105) + buf_set_byte(buf, off + 2, 109) + buf_set_byte(buf, off + 3, 105) + buf_set_byte(buf, off + 4, 110) + buf_set_byte(buf, off + 5, 103) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_kind_8(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 105) + buf_set_byte(buf, off + 1, 110) + buf_set_byte(buf, off + 2, 116) + buf_set_byte(buf, off + 3, 101) + buf_set_byte(buf, off + 4, 110) + buf_set_byte(buf, off + 5, 116) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_kind_9(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 114) + buf_set_byte(buf, off + 1, 101) + buf_set_byte(buf, off + 2, 118) + buf_set_byte(buf, off + 3, 105) + buf_set_byte(buf, off + 4, 101) + buf_set_byte(buf, off + 5, 119) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn lit_kind_10(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28259022710859116) in
  let b0 = (_c0 & 0) + (buf) in
  b0;

effect(mmap)
fn find_tool(b:int, off:int, alen:int) -> int =
  let b0 = lit_tool_0(b, 4096) in cmp_buf_lit(b0, off, alen, 17) == 1 ? 0 :
  let b1 = lit_tool_1(b, 4096) in cmp_buf_lit(b1, off, alen, 17) == 1 ? 1 :
  let b2 = lit_tool_2(b, 4096) in cmp_buf_lit(b2, off, alen, 30) == 1 ? 2 :
  let b3 = lit_tool_3(b, 4096) in cmp_buf_lit(b3, off, alen, 19) == 1 ? 3 :
  let b4 = lit_tool_4(b, 4096) in cmp_buf_lit(b4, off, alen, 20) == 1 ? 4 :
  let b5 = lit_tool_5(b, 4096) in cmp_buf_lit(b5, off, alen, 20) == 1 ? 5 :
  let b6 = lit_tool_6(b, 4096) in cmp_buf_lit(b6, off, alen, 21) == 1 ? 6 :
  let b7 = lit_tool_7(b, 4096) in cmp_buf_lit(b7, off, alen, 20) == 1 ? 7 :
  let b8 = lit_tool_8(b, 4096) in cmp_buf_lit(b8, off, alen, 20) == 1 ? 8 :
  let b9 = lit_tool_9(b, 4096) in cmp_buf_lit(b9, off, alen, 19) == 1 ? 9 :
  let b10 = lit_tool_10(b, 4096) in cmp_buf_lit(b10, off, alen, 20) == 1 ? 10 :
  let b11 = lit_tool_11(b, 4096) in cmp_buf_lit(b11, off, alen, 19) == 1 ? 11 :
  let b12 = lit_tool_12(b, 4096) in cmp_buf_lit(b12, off, alen, 19) == 1 ? 12 :
  let b13 = lit_tool_13(b, 4096) in cmp_buf_lit(b13, off, alen, 16) == 1 ? 13 :
  let b14 = lit_tool_14(b, 4096) in cmp_buf_lit(b14, off, alen, 20) == 1 ? 14 :
  let b15 = lit_tool_15(b, 4096) in cmp_buf_lit(b15, off, alen, 23) == 1 ? 15 :
  let b16 = lit_tool_16(b, 4096) in cmp_buf_lit(b16, off, alen, 19) == 1 ? 16 :
  let b17 = lit_tool_17(b, 4096) in cmp_buf_lit(b17, off, alen, 20) == 1 ? 17 :
  let b18 = lit_tool_18(b, 4096) in cmp_buf_lit(b18, off, alen, 19) == 1 ? 18 :
  let b19 = lit_tool_19(b, 4096) in cmp_buf_lit(b19, off, alen, 19) == 1 ? 19 :
  let b20 = lit_tool_20(b, 4096) in cmp_buf_lit(b20, off, alen, 18) == 1 ? 20 :
  let b21 = lit_tool_21(b, 4096) in cmp_buf_lit(b21, off, alen, 23) == 1 ? 21 :
  (0 - 1);

fn tool_mutating(id:int) -> int =
  id == 1 ? 1 :
  id == 2 ? 1 :
  id == 5 ? 1 :
  id == 9 ? 1 :
  id == 11 ? 1 :
  id == 12 ? 1 :
  id == 14 ? 1 :
  id == 15 ? 1 :
  id == 16 ? 1 :
  id == 17 ? 1 :
  id == 19 ? 1 :
  id == 20 ? 1 :
  id == 21 ? 1 :
  0;

effect(mmap)
fn find_area(b:int, off:int, alen:int) -> int =
  let b0 = lit_area_0(b, 4096) in cmp_buf_lit(b0, off, alen, 8) == 1 ? 1 :
  let b1 = lit_area_1(b, 4096) in cmp_buf_lit(b1, off, alen, 8) == 1 ? 1 :
  let b2 = lit_area_2(b, 4096) in cmp_buf_lit(b2, off, alen, 5) == 1 ? 1 :
  let b3 = lit_area_3(b, 4096) in cmp_buf_lit(b3, off, alen, 7) == 1 ? 1 :
  let b4 = lit_area_4(b, 4096) in cmp_buf_lit(b4, off, alen, 7) == 1 ? 1 :
  let b5 = lit_area_5(b, 4096) in cmp_buf_lit(b5, off, alen, 5) == 1 ? 1 :
  let b6 = lit_area_6(b, 4096) in cmp_buf_lit(b6, off, alen, 7) == 1 ? 1 :
  let b7 = lit_area_7(b, 4096) in cmp_buf_lit(b7, off, alen, 9) == 1 ? 1 :
  let b8 = lit_area_8(b, 4096) in cmp_buf_lit(b8, off, alen, 5) == 1 ? 1 :
  0;

effect(mmap)
fn find_kind(b:int, off:int, alen:int) -> int =
  let b0 = lit_kind_0(b, 4096) in cmp_buf_lit(b0, off, alen, 8) == 1 ? 1 :
  let b1 = lit_kind_1(b, 4096) in cmp_buf_lit(b1, off, alen, 7) == 1 ? 1 :
  let b2 = lit_kind_2(b, 4096) in cmp_buf_lit(b2, off, alen, 10) == 1 ? 1 :
  let b3 = lit_kind_3(b, 4096) in cmp_buf_lit(b3, off, alen, 4) == 1 ? 1 :
  let b4 = lit_kind_4(b, 4096) in cmp_buf_lit(b4, off, alen, 8) == 1 ? 1 :
  let b5 = lit_kind_5(b, 4096) in cmp_buf_lit(b5, off, alen, 11) == 1 ? 1 :
  let b6 = lit_kind_6(b, 4096) in cmp_buf_lit(b6, off, alen, 8) == 1 ? 1 :
  let b7 = lit_kind_7(b, 4096) in cmp_buf_lit(b7, off, alen, 6) == 1 ? 1 :
  let b8 = lit_kind_8(b, 4096) in cmp_buf_lit(b8, off, alen, 6) == 1 ? 1 :
  let b9 = lit_kind_9(b, 4096) in cmp_buf_lit(b9, off, alen, 6) == 1 ? 1 :
  let b10 = lit_kind_10(b, 4096) in cmp_buf_lit(b10, off, alen, 7) == 1 ? 1 :
  0;

effect(mmap)
fn put_tool_by_id(b:int, dst:int, id:int) -> int =
  id == 0 ? lit_tool_0(b, dst) :
  id == 1 ? lit_tool_1(b, dst) :
  id == 2 ? lit_tool_2(b, dst) :
  id == 3 ? lit_tool_3(b, dst) :
  id == 4 ? lit_tool_4(b, dst) :
  id == 5 ? lit_tool_5(b, dst) :
  id == 6 ? lit_tool_6(b, dst) :
  id == 7 ? lit_tool_7(b, dst) :
  id == 8 ? lit_tool_8(b, dst) :
  id == 9 ? lit_tool_9(b, dst) :
  id == 10 ? lit_tool_10(b, dst) :
  id == 11 ? lit_tool_11(b, dst) :
  id == 12 ? lit_tool_12(b, dst) :
  id == 13 ? lit_tool_13(b, dst) :
  id == 14 ? lit_tool_14(b, dst) :
  id == 15 ? lit_tool_15(b, dst) :
  id == 16 ? lit_tool_16(b, dst) :
  id == 17 ? lit_tool_17(b, dst) :
  id == 18 ? lit_tool_18(b, dst) :
  id == 19 ? lit_tool_19(b, dst) :
  id == 20 ? lit_tool_20(b, dst) :
  id == 21 ? lit_tool_21(b, dst) :
  b;

fn tool_len(id:int) -> int =
  id == 0 ? 17 :
  id == 1 ? 17 :
  id == 2 ? 30 :
  id == 3 ? 19 :
  id == 4 ? 20 :
  id == 5 ? 20 :
  id == 6 ? 21 :
  id == 7 ? 20 :
  id == 8 ? 20 :
  id == 9 ? 19 :
  id == 10 ? 20 :
  id == 11 ? 19 :
  id == 12 ? 19 :
  id == 13 ? 16 :
  id == 14 ? 20 :
  id == 15 ? 23 :
  id == 16 ? 19 :
  id == 17 ? 20 :
  id == 18 ? 19 :
  id == 19 ? 19 :
  id == 20 ? 18 :
  id == 21 ? 23 :
  0;


effect(mmap, write)
fn tools_list_step(b:int, i:int) -> int =
  let b0 = i > 0 ? emit_tl_comma(b) : b in
  let b1 = emit_tl_item_p(b0) in
  let b2 = put_tool_by_id(b1, 15360, i) in
  let w1 = sys_write(1, b2 + 15360, tool_len(i)) in
  let b3 = w1 >= (0 - 1000000) ? emit_tl_item_m(b2) : b2 in
  tool_mutating(i) == 1 ? emit_tl_true(b3) : emit_tl_false(b3);

effect(mmap, write)
fn cmd_tools_list(b:int) -> int =
  let b0 = emit_tl_open(b) in
  let b1 = iterate(tools_list_step, 22, b0) in
  let _w = emit_tl_close(b1) in
  (_w != 0 ? 0 : 0);


effect(mmap)
fn is_http_scheme(b:int, off:int, len:int) -> int =
  let m1 = len >= 7 ? (
    to_low(buf_byte(b, off)) == 104 && to_low(buf_byte(b, off + 1)) == 116 &&
    to_low(buf_byte(b, off + 2)) == 116 && to_low(buf_byte(b, off + 3)) == 112 &&
    buf_byte(b, off + 4) == 58 && buf_byte(b, off + 5) == 47 && buf_byte(b, off + 6) == 47 ? 1 : 0
  ) : 0 in
  let m2 = len >= 8 ? (
    to_low(buf_byte(b, off)) == 104 && to_low(buf_byte(b, off + 1)) == 116 &&
    to_low(buf_byte(b, off + 2)) == 116 && to_low(buf_byte(b, off + 3)) == 112 &&
    to_low(buf_byte(b, off + 4)) == 115 && buf_byte(b, off + 5) == 58 &&
    buf_byte(b, off + 6) == 47 && buf_byte(b, off + 7) == 47 ? 1 : 0
  ) : 0 in
  (m1 == 1 || m2 == 1) ? 1 : 0;

// Substring search: needle in 4096 (len ndl_len), hay at s_hay_off (len s_hay_len)
effect(mmap)
fn substr_step(b:int, i:int) -> int =
  let h_off = rd64(b, 2024) in
  let h_len = rd64(b, 2032) in
  let n_len = rd64(b, 2040) in
  (rd64(b, 2048) != 0 || i + n_len > h_len) ? b : (
    let ok = cmp_buf_eq(b, h_off + i, 4096, n_len) in
    let z = ok == 1 ? wr64(b, 2048, 1) : 0 in
    b + (z & 0)
  );

effect(mmap)
fn hay_contains(b:int, h_off:int, h_len:int, n_len:int) -> int =
  n_len > h_len ? 0 : (
    let z = wr64(b, 2024, h_off) + wr64(b, 2032, h_len) + wr64(b, 2040, n_len) + wr64(b, 2048, 0) in
    let b1 = iterate(substr_step, h_len - n_len + 1, b) + (z & 0) in
    rd64(b1, 2048)
  );

// Query param lookup: query at h_off (h_len), key in 4096 (klen)
// Sets 2016=present, 2000=voff, 2008=vlen
effect(mmap)
fn q_scan_end_step(b:int, i:int) -> int =
  let cur = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  let f = rd64(b, 1840) in
  let z = (f != 0 || cur + i >= end) ? 0 :
    (buf_byte(b, cur + i) == 38 ? (wr64(b, 1848, cur + i) + wr64(b, 1840, 1)) : 0) in
  b + (z & 0);

effect(mmap)
fn q_scan_eq_step(b:int, i:int) -> int =
  let cur = rd64(b, 2064) in
  let amp = rd64(b, 1848) in
  let f = rd64(b, 1840) in
  let z = (f != 0 || cur + i >= amp) ? 0 :
    (buf_byte(b, cur + i) == 61 ? (wr64(b, 1856, cur + i) + wr64(b, 1840, 1)) : 0) in
  b + (z & 0);

effect(mmap)
fn q_iter_step(b:int, _k:int) -> int =
  let cur = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  (rd64(b, 2016) != 0 || cur >= end) ? b : (
    let z0 = wr64(b, 1840, 0) + wr64(b, 1848, end) in
    let b1 = iterate(q_scan_end_step, end - cur, b) + (z0 & 0) in
    let amp = rd64(b1, 1848) in
    let z1 = wr64(b1, 1840, 0) + wr64(b1, 1856, amp) in
    let b2 = iterate(q_scan_eq_step, amp - cur, b1) + (z1 & 0) in
    let eq = rd64(b2, 1856) in
    let klen = rd64(b2, 1992) in
    let hit = (eq - cur == klen) ? cmp_buf_eq(b2, cur, 4096, klen) : 0 in
    let vs = eq < amp ? eq + 1 : amp in
    let z2 = (hit == 1 ? (wr64(b2, 2016, 1) + wr64(b2, 2000, vs) + wr64(b2, 2008, amp - vs)) : 0) +
             wr64(b2, 2064, amp < end ? amp + 1 : end) in
    b2 + (z2 & 0)
  );

effect(mmap)
fn get_qparam(b:int, q_off:int, q_len:int, k_len:int) -> int =
  let z = wr64(b, 2064, q_off) + wr64(b, 2032, q_off + q_len) + wr64(b, 1992, k_len) +
          wr64(b, 2016, 0) + wr64(b, 2000, 0) + wr64(b, 2008, 0) in
  z != 999999999 ? (q_len > 0 ? iterate(q_iter_step, 16, b) : b) : b;

// JSON string extract: json at h_off (h_len), key (quoted e.g. "method") at 4096 (k_len)
// Extracts value to dst=15360, sets 2016=found, 2008=len
effect(mmap)
fn j_skip_ws_step(b:int, _i:int) -> int =
  let p = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  (p < end && is_ws(buf_byte(b, p)) == 1) ? (let z = wr64(b, 2064, p + 1) in b + (z & 0)) : b;

effect(mmap)
fn j_copy_val_step(b:int, _i:int) -> int =
  let p = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  let done = rd64(b, 2048) in
  let j = rd64(b, 2008) in
  (done != 0 || p >= end) ? b : (
    let c = buf_byte(b, p) in
    c == 34 ? (let z = wr64(b, 2048, 1) + wr64(b, 2016, 1) in b + (z & 0)) : (
      (c == 92 && p + 1 < end) ? (
        let z = buf_set_byte(b, 15360 + j, buf_byte(b, p + 1)) + wr64(b, 2008, j + 1) + wr64(b, 2064, p + 2) in
        b + (z & 0)
      ) : (
        let z = buf_set_byte(b, 15360 + j, c) + wr64(b, 2008, j + 1) + wr64(b, 2064, p + 1) in
        b + (z & 0)
      )
    )
  );

effect(mmap)
fn j_find_step(b:int, i:int) -> int =
  let h_off = rd64(b, 2024) in
  let h_end = rd64(b, 2032) in
  let k_len = rd64(b, 1992) in
  (rd64(b, 2016) != 0 || h_off + i + k_len > h_end) ? b : (
    cmp_buf_eq(b, h_off + i, 4096, k_len) == 0 ? b : (
      let z0 = wr64(b, 2064, h_off + i + k_len) in
      let b1 = iterate(j_skip_ws_step, 32, b) + (z0 & 0) in
      let p1 = rd64(b1, 2064) in
      (p1 < h_end && buf_byte(b1, p1) == 58) ? (
        let z1 = wr64(b1, 2064, p1 + 1) in
        let b2 = iterate(j_skip_ws_step, 32, b1) + (z1 & 0) in
        let p2 = rd64(b2, 2064) in
        (p2 < h_end && buf_byte(b2, p2) == 34) ? (
          let z2 = wr64(b2, 2064, p2 + 1) + wr64(b2, 2008, 0) + wr64(b2, 2048, 0) in
          iterate(j_copy_val_step, 63, b2) + (z2 & 0)
        ) : b2
      ) : b1
    )
  );

effect(mmap)
fn json_extract_str(b:int, h_off:int, h_len:int, k_len:int) -> int =
  let z = wr64(b, 2024, h_off) + wr64(b, 2032, h_off + h_len) + wr64(b, 1992, k_len) + wr64(b, 2016, 0) + wr64(b, 2008, 0) in
  z != 999999999 ? (h_len >= k_len ? iterate(j_find_step, h_len - k_len + 1, b) : b) : b;

effect(mmap, openat, read, close, write)
fn cmd_verify(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let slen = rd64(b1, 1808) in
  let z0 = wr64(b1, 1960, 0) in
  let b2 = iterate(find_last_slash_step, slen, b1) + (z0 & 0) in
  let dlen = rd64(b2, 1960) in
  let z1 = wr64(b2, 1864, 9216) + wr64(b2, 1872, 13312) in
  let b3 = (z1 & 0) + ((dlen > 0 ? iterate(copy_buf_step, dlen, b2) : b2)) in
  let b4 = read_file_nofollow(b3, 9216, 65536, 65535) in
  let st = rd64(b4, 1896) in
  st == 3 ? (let _e = emit_fail_open_sums(b4) in (_e != 0 ? 1 : 1)) : (
    let tot = rd64(b4, 1888) in
    (st != 1 || tot <= 0) ? (let _e = emit_fail_read_sums(b4) in (_e != 0 ? 1 : 1)) : (
      let z2 = wr64(b4, 1920, 0) + wr64(b4, 1928, tot) + wr64(b4, 1936, 0) + wr64(b4, 1944, 0) + wr64(b4, 1952, 0) in
      let b5 = iterate(verify_line_iter, 256, b4) + (z2 & 0) in
      let fail = rd64(b5, 1952) in
      let ok = rd64(b5, 1936) in
      let total = rd64(b5, 1944) in
      fail == 1 ? (let _e = emit_fail_malformed(b5) in (_e != 0 ? 1 : 1)) :
      fail == 2 ? (let _e = emit_fail_open_tgt(b5) in (_e != 0 ? 1 : 1)) :
      fail == 3 ? (let _e = emit_fail_hash(b5) in (_e != 0 ? 1 : 1)) :
      total == 0 ? (let _e = emit_fail_empty(b5) in (_e != 0 ? 1 : 1)) : (
        let b6 = emit_gate_pass_pfx(b5) in
        let b7 = emit_u64(b6, 1, ok) in
        let b8 = emit_slash(b7) in
        let b9 = emit_u64(b8, 1, total) in
        let _w = emit_nl(b9) in
        (_w != 0 ? 0 : 0)
      )
    )
  );

effect(mmap)
fn find_qmark_step(b:int, i:int) -> int =
  let z = (rd64(b, 1840) == 0 && buf_byte(b, 10240 + i) == 63) ? (wr64(b, 1840, 1) + wr64(b, 1848, i)) : 0 in
  b + (z & 0);

effect(mmap, write)
fn cmd_http_route(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let mlen = rd64(b1, 1808) in
  let b2 = copy_argv_z(b1, 3, 10240, 1024) in
  let tlen = rd64(b2, 1808) in
  let z0 = wr64(b2, 1840, 0) + wr64(b2, 1848, tlen) in
  let b3 = iterate(find_qmark_step, tlen, b2) + (z0 & 0) in
  let plen = rd64(b3, 1848) in
  let has_q = rd64(b3, 1840) in
  let q_off = has_q == 1 ? 10240 + plen + 1 : 10240 + tlen in
  let q_len = has_q == 1 ? tlen - plen - 1 : 0 in
  let bg = lit_GET(b3, 4096) in
  let is_get = (mlen == 3 && buf_byte(bg, 9216) == 71 && buf_byte(bg, 9217) == 69 && buf_byte(bg, 9218) == 84) ? 1 : 0 in
  let bp = lit_POST(bg, 4096) in
  let is_post = (mlen == 4 && buf_byte(bp, 9216) == 80 && buf_byte(bp, 9217) == 79 && buf_byte(bp, 9218) == 83 && buf_byte(bp, 9219) == 84) ? 1 : 0 in
  let br = lit_v1_root(bp, 4096) in
  (is_get == 1 && cmp_buf_lit(br, 10240, plen, 8) == 1) ? (let _w = emit_r200_root(br) in (_w != 0 ? 0 : 0)) : (
    let bc = lit_v1_rec(br, 4096) in
    (is_post == 1 && cmp_buf_lit(bc, 10240, plen, 11) == 1) ? (let _w = emit_r200_rec(bc) in (_w != 0 ? 0 : 0)) : (
      let bn = lit_v1_node(bc, 4096) in
      (is_get == 1 && cmp_buf_lit(bn, 10240, plen, 8) == 1) ? (
        let bk1 = lit_root(bn, 4096) in
        let bq1 = get_qparam(bk1, q_off, q_len, 4) in
        let pr = rd64(bq1, 2016) in
        let r_off = rd64(bq1, 2000) in
        let r_len = rd64(bq1, 2008) in
        let r_ok = (pr == 1 && is_hex64(bq1, r_off, r_len) == 1) ? 1 : 0 in
        let bk2 = lit_prefix(bq1, 4096) in
        let bq2 = get_qparam(bk2, q_off, q_len, 6) in
        let pp = rd64(bq2, 2016) in
        let p_off = rd64(bq2, 2000) in
        let p_len = rd64(bq2, 2008) in
        let p_ok = (pp == 1 && is_hex_pref(bq2, p_off, p_len) == 1) ? 1 : 0 in
        (r_ok == 1 && p_ok == 1) ? (
          let be = emit_r200_node(bq2) in
          let w1 = sys_write(1, be + r_off, r_len) in
          let be2 = w1 >= (0 - 1000000) ? emit_sp(be) : be in
          let w2 = p_len > 0 ? sys_write(1, be2 + p_off, p_len) : 0 in
          let _w = w2 >= (0 - 1000000) ? emit_nl(be2) : be2 in
          (_w != 0 ? 0 : 0)
        ) : (let _w = emit_r400_node(bq2) in (_w != 0 ? 1 : 1))
      ) : (
        let bs = lit_v1_scan(bn, 4096) in
        (is_get == 1 && cmp_buf_lit(bs, 10240, plen, 8) == 1) ? (
          let bk1 = lit_root(bs, 4096) in
          let bq1 = get_qparam(bk1, q_off, q_len, 4) in
          let pr = rd64(bq1, 2016) in
          let r_off = rd64(bq1, 2000) in
          let r_len = rd64(bq1, 2008) in
          let r_ok = (pr == 1 && is_hex64(bq1, r_off, r_len) == 1) ? 1 : 0 in
          let bk2 = lit_after(bq1, 4096) in
          let bq2 = get_qparam(bk2, q_off, q_len, 5) in
          let pa = rd64(bq2, 2016) in
          let a_off = rd64(bq2, 2000) in
          let a_len = rd64(bq2, 2008) in
          let a_ok = (pa == 0 || is_hex64(bq2, a_off, a_len) == 1) ? 1 : 0 in
          (r_ok == 1 && a_ok == 1) ? (
            let be = emit_r200_scan(bq2) in
            let w1 = sys_write(1, be + r_off, r_len) in
            let be2 = w1 >= (0 - 1000000) ? emit_sp(be) : be in
            let be3 = pa == 1 ? (let w2 = sys_write(1, be2 + a_off, a_len) in w2 >= (0 - 1000000) ? be2 : be2) : emit_dash(be2) in
            let _w = emit_nl(be3) in
            (_w != 0 ? 0 : 0)
          ) : (let _w = emit_r400_scan(bq2) in (_w != 0 ? 1 : 1))
        ) : (let _w = emit_r404(bs) in (_w != 0 ? 1 : 1))
      )
    )
  );

effect(mmap, write)
fn cmd_http_resp(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let slen = rd64(b1, 1808) in
  let b2 = copy_argv_z(b1, 3, 10240, 1024) in
  let blen = rd64(b2, 1808) in
  let b3 = parse_u64(b2, 9216, slen) in
  let status = rd64(b3, 1968) in
  let ok = rd64(b3, 1976) in
  (ok == 0 || status < 100 || status > 599) ? 1 : (
    let b4 = emit_http11(b3) in
    let b5 = emit_u64(b4, 1, status) in
    let b6 = status == 200 ? emit_reason_ok(b5) :
             status == 400 ? emit_reason_bad(b5) :
             status == 404 ? emit_reason_nf(b5) :
             status == 409 ? emit_reason_cf(b5) : emit_reason_st(b5) in
    let b7 = emit_hdr_mid(b6) in
    let b8 = emit_u64(b7, 1, blen) in
    let b9 = emit_hdr_end(b8) in
    let _w = blen > 0 ? sys_write(1, b9 + 10240, blen) : 0 in
    (_w != 0 ? 0 : 0)
  );

effect(mmap)
fn url_trim_step(b:int, _i:int) -> int =
  let l = rd64(b, 1856) in
  (l > 0 && buf_byte(b, 9216 + l - 1) == 47) ? (let z = wr64(b, 1856, l - 1) in b + (z & 0)) : b;

effect(mmap)
fn url_check2_step(b:int, i:int) -> int =
  let start = rd64(b, 1856) in
  let c = buf_byte(b, 9216 + start + i) in
  let in_auth = rd64(b, 1840) in
  let z = (c == 63 || c == 35) ? wr64(b, 1848, 1) :
    (in_auth == 1 ? (c == 47 ? wr64(b, 1840, 0) : (c == 64 ? wr64(b, 1848, 1) : 0)) : 0) in
  b + (z & 0);

effect(mmap, write)
fn cmd_peer_url2(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let ulen = rd64(b1, 1808) in
  is_http_scheme(b1, 9216, ulen) == 0 ? (let _w = emit_reject_nl(b1) in (_w != 0 ? 1 : 1)) : (
    let start = (buf_byte(b1, 9216 + 4) == 58) ? 7 : 8 in
    let z0 = wr64(b1, 1840, 1) + wr64(b1, 1848, 0) + wr64(b1, 1856, start) in
    let b2 = iterate(url_check2_step, ulen - start, b1) + (z0 & 0) in
    rd64(b2, 1848) == 1 ? (let _w = emit_reject_nl(b2) in (_w != 0 ? 1 : 1)) : (
      let z2 = wr64(b2, 1856, ulen) in
      let b4 = iterate(url_trim_step, 16, b2) + (z2 & 0) in
      let tlen = rd64(b4, 1856) in
      let be = emit_ok_sp(b4) in
      let w1 = tlen > 0 ? sys_write(1, be + 9216, tlen) : 0 in
      let _w = w1 >= (0 - 1000000) ? emit_slash_nl(be) : be in
      (_w != 0 ? 0 : 0)
    )
  );

effect(mmap, write)
fn cmd_cat_fn(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let nlen = rd64(b1, 1808) in
  let bj = lit_dot_json(b1, 4096) in
  (nlen != 69 || cmp_buf_eq(bj, 9216 + 64, 4096, 5) == 0 || is_hex64(bj, 9216, 64) == 0) ?
    (let _w = emit_reject_nl(bj) in (_w != 0 ? 1 : 1)) : (
      let be = emit_ok_sp(bj) in
      let w1 = sys_write(1, be + 9216, 64) in
      let _w = w1 >= (0 - 1000000) ? emit_nl(be) : be in
      (_w != 0 ? 0 : 0)
    );

effect(mmap, write)
fn cmd_pull_strat(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let b1p = parse_u64(b1, 9216, rd64(b1, 1808)) in
  let rcount = rd64(b1p, 1968) in
  let ok1 = rd64(b1p, 1976) in
  let b2 = copy_argv_z(b1p, 3, 9216, 1024) in
  let b2p = parse_u64(b2, 9216, rd64(b2, 1808)) in
  let ksize = rd64(b2p, 1968) in
  let ok2 = rd64(b2p, 1976) in
  let b3 = copy_argv_z(b2p, 4, 9216, 1024) in
  let b3p = parse_i64(b3, 9216, rd64(b3, 1808)) in
  let mraw = rd64(b3p, 1968) in
  let mneg = rd64(b3p, 1984) in
  let ok3 = rd64(b3p, 1976) in
  let b4 = copy_argv_z(b3p, 5, 9216, 1024) in
  let b4p = parse_u64(b4, 9216, rd64(b4, 1808)) in
  let cov = rd64(b4p, 1968) in
  let ok4 = rd64(b4p, 1976) in
  (ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0) ? 1 : (
    cov != 0 ? (let _w = emit_covered(b4p) in (_w != 0 ? 0 : 0)) : (
      let thr = rcount / 16 in
      (rcount >= 64 && rcount <= 2048 && ksize <= thr && (mneg == 1 || mraw <= thr)) ?
        (let _w = emit_scan(b4p) in (_w != 0 ? 0 : 0)) :
        (let _w = emit_merkle(b4p) in (_w != 0 ? 0 : 0))
    )
  );

effect(mmap)
fn batch_dup_step(b:int, j:int) -> int =
  let cur_off = rd64(b, 1848) in
  let z = cmp_buf_eq(b, 16384 + j * 64, cur_off, 64) == 1 ? wr64(b, 2072, 3) : 0 in
  b + (z & 0);

effect(mmap)
fn batch_comma_step(b:int, i:int) -> int =
  let p = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  let f = rd64(b, 1840) in
  let z = (f != 0 || p + i >= end) ? 0 :
    (buf_byte(b, 10240 + p + i) == 44 ? (wr64(b, 1856, p + i) + wr64(b, 1840, 1)) : 0) in
  b + (z & 0);

effect(mmap)
fn batch_iter_step(b:int, _k:int) -> int =
  let p = rd64(b, 2064) in
  let end = rd64(b, 2032) in
  let cnt = rd64(b, 2056) in
  (rd64(b, 2072) != 0 || p >= end) ? b : (
    let z0 = wr64(b, 1840, 0) + wr64(b, 1856, end) in
    let b1 = iterate(batch_comma_step, end - p, b) + (z0 & 0) in
    let c = rd64(b1, 1856) in
    (c - p != 64 || cnt >= 64) ? (let z = wr64(b1, 2072, 2) in b1 + (z & 0)) : (
      is_hex64(b1, 10240 + p, 64) == 0 ? (let z = wr64(b1, 2072, 2) in b1 + (z & 0)) : (
        let z1 = wr64(b1, 1848, 10240 + p) in
        let b2 = (z1 & 0) + ((cnt > 0 ? iterate(batch_dup_step, cnt, b1) : b1)) in
        rd64(b2, 2072) != 0 ? b2 : (
          let z2 = wr64(b2, 1864, 10240 + p) + wr64(b2, 1872, 16384 + cnt * 64) in
          let b3 = iterate(copy_buf_step, 64, b2) + (z2 & 0) in
          let z3 = wr64(b3, 2056, cnt + 1) + wr64(b3, 2064, c < end ? c + 1 : end) in
          b3 + (z3 & 0)
        )
      )
    )
  );

effect(mmap, write)
fn cmd_batch_val(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let rlen = rd64(b1, 1808) in
  let b2 = copy_argv_z(b1, 3, 10240, 8192) in
  let clen = rd64(b2, 1808) in
  is_hex64(b2, 9216, rlen) == 0 ? (let _w = emit_reject_root(b2) in (_w != 0 ? 1 : 1)) : (
    clen == 0 ? (let _w = emit_reject_empty(b2) in (_w != 0 ? 1 : 1)) : (
      let z0 = wr64(b2, 2064, 0) + wr64(b2, 2032, clen) + wr64(b2, 2056, 0) + wr64(b2, 2072, 0) in
      let b3 = iterate(batch_iter_step, 65, b2) + (z0 & 0) in
      let fail = rd64(b3, 2072) in
      fail == 2 ? (let _w = emit_reject_id(b3) in (_w != 0 ? 1 : 1)) :
      fail == 3 ? (let _w = emit_reject_dup(b3) in (_w != 0 ? 1 : 1)) : (
        let be = emit_ok_sp(b3) in
        let be2 = emit_u64(be, 1, rd64(b3, 2056)) in
        let _w = emit_nl(be2) in
        (_w != 0 ? 0 : 0)
      )
    )
  );

effect(mmap, write)
fn cmd_stdio(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 1024) in
  let jlen = rd64(b1, 1808) in
  let ba = lit_rpc20a(b1, 4096) in
  let h1 = hay_contains(ba, 9216, jlen, 15) in
  let bb = lit_rpc20b(ba, 4096) in
  let h2 = hay_contains(bb, 9216, jlen, 16) in
  (h1 == 0 && h2 == 0) ? (let _w = emit_rpc_inv(bb) in (_w != 0 ? 1 : 1)) : (
    let bm = lit_key_method(bb, 4096) in
    let be = json_extract_str(bm, 9216, jlen, 8) in
    rd64(be, 2016) == 0 ? (let _w = emit_rpc_miss_m(be) in (_w != 0 ? 1 : 1)) : (
      let mlen = rd64(be, 2008) in
      let b_i = lit_m_init(be, 4096) in
      cmp_buf_lit(b_i, 15360, mlen, 10) == 1 ? (let _w = emit_rpc_init(b_i) in (_w != 0 ? 0 : 0)) : (
        let b_p = lit_m_ping(b_i, 4096) in
        cmp_buf_lit(b_p, 15360, mlen, 4) == 1 ? (let _w = emit_rpc_ping(b_p) in (_w != 0 ? 0 : 0)) : (
          let b_l = lit_m_tlist(b_p, 4096) in
          cmp_buf_lit(b_l, 15360, mlen, 10) == 1 ? (let _w = emit_rpc_tlist(b_l) in (_w != 0 ? 0 : 0)) : (
            let b_c = lit_m_tcall(b_l, 4096) in
            cmp_buf_lit(b_c, 15360, mlen, 10) == 1 ? (
              let bk = lit_key_name(b_c, 4096) in
              let bn = json_extract_str(bk, 9216, jlen, 6) in
              let nlen = rd64(bn, 2008) in
              let found = rd64(bn, 2016) in
              let tid = found == 1 ? find_tool(bn, 15360, nlen) : (0 - 1) in
              tid < 0 ? (let _w = emit_rpc_unk_t(bn) in (_w != 0 ? 1 : 1)) : (
                let o1 = emit_rpc_call_p(bn) in
                let w1 = sys_write(1, o1 + 15360, nlen) in
                let o2 = w1 >= (0 - 1000000) ? emit_rpc_call_m(o1) : o1 in
                let _w = tool_mutating(tid) == 1 ? emit_rpc_true_e(o2) : emit_rpc_false_e(o2) in
                (_w != 0 ? 0 : 0)
              )
            ) : (let _w = emit_rpc_nometh(b_c) in (_w != 0 ? 1 : 1))
          )
        )
      )
    )
  );

effect(mmap, openat, read, close, write)
fn dispatch_cmd(b:int, argc:int, clen:int) -> int =
  let b0 = lit_selftest(b, 4096) in
  cmp_buf_lit(b0, 8192, clen, 10) == 1 ? (let _w = emit_selftest_ok(b0) in (_w != 0 ? 0 : 0)) : (
  let b1 = lit_verify(b0, 4096) in
  (cmp_buf_lit(b1, 8192, clen, 8) == 1 && argc == 3) ? cmd_verify(b1) : (
  let b2 = lit_http_route(b1, 4096) in
  (cmp_buf_lit(b2, 8192, clen, 10) == 1 && argc == 4) ? cmd_http_route(b2) : (
  let b3 = lit_http_resp(b2, 4096) in
  (cmp_buf_lit(b3, 8192, clen, 13) == 1 && argc == 4) ? cmd_http_resp(b3) : (
  let b4 = lit_peer_url(b3, 4096) in
  (cmp_buf_lit(b4, 8192, clen, 17) == 1 && argc == 3) ? cmd_peer_url2(b4) : (
  let b5 = lit_cat_fn(b4, 4096) in
  (cmp_buf_lit(b5, 8192, clen, 22) == 1 && argc == 3) ? cmd_cat_fn(b5) : (
  let b6 = lit_pull_strat(b5, 4096) in
  (cmp_buf_lit(b6, 8192, clen, 13) == 1 && argc == 6) ? cmd_pull_strat(b6) : (
  let b7 = lit_batch_val(b6, 4096) in
  (cmp_buf_lit(b7, 8192, clen, 14) == 1 && argc == 4) ? cmd_batch_val(b7) : (
  let b8 = lit_cl_chk(b7, 4096) in
  (cmp_buf_lit(b8, 8192, clen, 20) == 1 && argc == 3) ? (
    let ba = copy_argv_z(b8, 2, 9216, 1024) in
    let bp = parse_u64(ba, 9216, rd64(ba, 1808)) in
    (rd64(bp, 1976) == 1 && rd64(bp, 1968) <= 67108864) ? (let _w = emit_ok_nl(bp) in (_w != 0 ? 0 : 0)) : (let _w = emit_reject_nl(bp) in (_w != 0 ? 1 : 1))
  ) : (
  let b9 = lit_scope_chk(b8, 4096) in
  (cmp_buf_lit(b9, 8192, clen, 11) == 1 && argc == 3) ? (
    let ba = copy_argv_z(b9, 2, 9216, 1024) in
    let sl = rd64(ba, 1808) in
    let br = lit_research(ba, 4096) in
    let m1 = cmp_buf_lit(br, 9216, sl, 8) in
    let bk = lit_knowledge(br, 4096) in
    let m2 = cmp_buf_lit(bk, 9216, sl, 9) in
    (m1 == 1 || m2 == 1) ? (
      let o1 = emit_ok_sp(bk) in
      let w1 = sys_write(1, o1 + 9216, sl) in
      let _w = w1 >= (0 - 1000000) ? emit_nl(o1) : o1 in (_w != 0 ? 0 : 0)
    ) : (let _w = emit_reject_nl(bk) in (_w != 0 ? 1 : 1))
  ) : (
  let b10 = lit_mcp_tlist(b9, 4096) in
  cmp_buf_lit(b10, 8192, clen, 14) == 1 ? cmd_tools_list(b10) : (
  let b11 = lit_mcp_tchk(b10, 4096) in
  (cmp_buf_lit(b11, 8192, clen, 14) == 1 && argc == 3) ? (
    let ba = copy_argv_z(b11, 2, 9216, 1024) in
    let tid = find_tool(ba, 9216, rd64(ba, 1808)) in
    tid < 0 ? (let _w = emit_reject_nl(ba) in (_w != 0 ? 1 : 1)) :
      (tool_mutating(tid) == 1 ? (let _w = emit_ok_mut(ba) in (_w != 0 ? 0 : 0)) : (let _w = emit_ok_ro(ba) in (_w != 0 ? 0 : 0)))
  ) : (
  let b12 = lit_mcp_stdio(b11, 4096) in
  (cmp_buf_lit(b12, 8192, clen, 18) == 1 && argc == 3) ? cmd_stdio(b12) : (
  let b13 = lit_mcp_area(b12, 4096) in
  (cmp_buf_lit(b13, 8192, clen, 14) == 1 && argc == 3) ? (
    let ba = copy_argv_z(b13, 2, 9216, 1024) in
    find_area(ba, 9216, rd64(ba, 1808)) == 1 ? (let _w = emit_ok_nl(ba) in (_w != 0 ? 0 : 0)) : (let _w = emit_reject_nl(ba) in (_w != 0 ? 1 : 1))
  ) : (
  let b14 = lit_mcp_kind(b13, 4096) in
  (cmp_buf_lit(b14, 8192, clen, 14) == 1 && argc == 3) ? (
    let ba = copy_argv_z(b14, 2, 9216, 1024) in
    find_kind(ba, 9216, rd64(ba, 1808)) == 1 ? (let _w = emit_ok_nl(ba) in (_w != 0 ? 0 : 0)) : (let _w = emit_reject_nl(ba) in (_w != 0 ? 1 : 1))
  ) : (let _w = emit_err_unknown(b14) in (_w != 0 ? 2 : 2))))))))))))))));

effect(mmap, openat, read, close, write)
fn main() -> int =
  let argc = cli_argc() in
  let b = sys_mmap_rw(2097152) in
  argc < 2 ? (let _w = emit_err_usage(b) in (_w != 0 ? 2 : 2)) : (
    let b1 = copy_argv_z(b, 1, 8192, 1024) in
    dispatch_cmd(b1, argc, rd64(b1, 1808))
  );
