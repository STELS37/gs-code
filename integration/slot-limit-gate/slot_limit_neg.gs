// Paired S3 local-slot-pool regression test (12 let bindings x 24 buf_set_byte ops)
effect(mmap)
/// Initialize the negative slot-limit test layout inside buffer b.
fn slnw16_init_test(b:int) -> int =
  let z0 = buf_set_u64(b, 0, 506097522914230528) + buf_set_u64(b, 8, 1084818905618843912) + buf_set_u64(b, 16, 1663540288323457296) in
  let z1 = buf_set_u64(b, 24, 2242261671028070680) + buf_set_u64(b, 32, 2820983053732684064) + buf_set_u64(b, 40, 3399704436437297448) in
  let z2 = buf_set_u64(b, 48, 3978425819141910832) + buf_set_u64(b, 56, 4557147201846524216) + buf_set_u64(b, 64, 5135868584551137600) in
  let z3 = buf_set_u64(b, 72, 5714589967255750984) + buf_set_u64(b, 80, 6293311349960364368) + buf_set_u64(b, 88, 6872032732664977752) in
  let z4 = buf_set_u64(b, 96, 7450754115369591136) + buf_set_u64(b, 104, 8029475498074204520) + buf_set_u64(b, 112, 8608196880778817904) in
  let z5 = buf_set_u64(b, 120, 35603820666583416) + buf_set_u64(b, 128, 578437695752307201) + buf_set_u64(b, 136, 1157159078456920585) in
  let z6 = buf_set_u64(b, 144, 1735880461161533969) + buf_set_u64(b, 152, 2314601843866147353) + buf_set_u64(b, 160, 2893323226570760737) in
  let z7 = buf_set_u64(b, 168, 3472044609275374121) + buf_set_u64(b, 176, 4050765991979987505) + buf_set_u64(b, 184, 4629487374684600889) in
  let z8 = buf_set_u64(b, 192, 5208208757389214273) + buf_set_u64(b, 200, 5786930140093827657) + buf_set_u64(b, 208, 6365651522798441041) in
  let z9 = buf_set_u64(b, 216, 6944372905503054425) + buf_set_u64(b, 224, 7523094288207667809) + buf_set_u64(b, 232, 8101815670912281193) in
  let z10 = buf_set_u64(b, 240, 8680537053616894577) + buf_set_u64(b, 248, 72196671462406777) + buf_set_u64(b, 256, 650777868590383874) in
  let z11 = buf_set_u64(b, 264, 1229499251294997258) + buf_set_u64(b, 272, 1808220633999610642) + buf_set_u64(b, 280, 2386942016704224026) in
  b + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0);
effect(mmap)
/// Run the negative slot-limit gate verification test.
fn main(a:int) -> int = let b = sys_mmap_rw(4096) in let r = slnw16_init_test(b) in r == b ? 0 : 99;
