// Pure-GS zero-libc Linux Btrfs Superblock Security Guard
// Strict linear s:ints, zero recursion, zero nested iterate, zero libc.
// Avoids signed i32 bit-31 shifts (LE32/LE64 read via 16-bit halves).
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, total, passed, failed, max_err_code=15, abi_ver=1, magic=0x42545246 "BTRF", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b_at(s:ints, base:int, off:int) -> int = r(s, base + off);
fn le16(s:ints, base:int, off:int) -> int = b_at(s, base, off) + b_at(s, base, off + 1) * 256;

fn u64_is_zero(s:ints, base:int, off:int) -> int =
  (le16(s, base, off) == 0 && le16(s, base, off + 2) == 0 &&
   le16(s, base, off + 4) == 0 && le16(s, base, off + 6) == 0) ? 1 : 0;

// Returns 1 if u64 at a > u64 at b
fn u64_gt(s:ints, base:int, a:int, b:int) -> int =
  (le16(s, base, a + 6) > le16(s, base, b + 6)) ? 1 :
  (le16(s, base, a + 6) < le16(s, base, b + 6) ? 0 :
  (le16(s, base, a + 4) > le16(s, base, b + 4) ? 1 :
  (le16(s, base, a + 4) < le16(s, base, b + 4) ? 0 :
  (le16(s, base, a + 2) > le16(s, base, b + 2) ? 1 :
  (le16(s, base, a + 2) < le16(s, base, b + 2) ? 0 :
  (le16(s, base, a) > le16(s, base, b) ? 1 : 0))))));

fn u32_pow2_rank(lo:int, hi:int) -> int =
  (hi == 0 && lo == 4096) ? 1 :
  (hi == 0 && lo == 8192 ? 2 :
  (hi == 0 && lo == 16384 ? 3 :
  (hi == 0 && lo == 32768 ? 4 :
  (hi == 1 && lo == 0 ? 5 : 0))));

fn lbl_char_ok(c:int) -> int =
  (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0;

// Verify byte i in label[0..255]: printable ASCII before NUL, and no non-NUL after NUL
fn lbl_pair_ok(c:int, prev:int) -> int =
  (lbl_char_ok(c) == 0) ? 0 : ((prev == 0 && c != 0) ? 0 : 1);

fn lbl_g0(s:ints, base:int) -> int = (lbl_char_ok(b_at(s, base, 299)) == 1 && lbl_pair_ok(b_at(s, base, 300), b_at(s, base, 299)) == 1 && lbl_pair_ok(b_at(s, base, 301), b_at(s, base, 300)) == 1 && lbl_pair_ok(b_at(s, base, 302), b_at(s, base, 301)) == 1 && lbl_pair_ok(b_at(s, base, 303), b_at(s, base, 302)) == 1 && lbl_pair_ok(b_at(s, base, 304), b_at(s, base, 303)) == 1 && lbl_pair_ok(b_at(s, base, 305), b_at(s, base, 304)) == 1 && lbl_pair_ok(b_at(s, base, 306), b_at(s, base, 305)) == 1 && lbl_pair_ok(b_at(s, base, 307), b_at(s, base, 306)) == 1 && lbl_pair_ok(b_at(s, base, 308), b_at(s, base, 307)) == 1 && lbl_pair_ok(b_at(s, base, 309), b_at(s, base, 308)) == 1 && lbl_pair_ok(b_at(s, base, 310), b_at(s, base, 309)) == 1 && lbl_pair_ok(b_at(s, base, 311), b_at(s, base, 310)) == 1 && lbl_pair_ok(b_at(s, base, 312), b_at(s, base, 311)) == 1 && lbl_pair_ok(b_at(s, base, 313), b_at(s, base, 312)) == 1 && lbl_pair_ok(b_at(s, base, 314), b_at(s, base, 313)) == 1) ? 1 : 0;
fn lbl_g1(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 315), b_at(s, base, 314)) == 1 && lbl_pair_ok(b_at(s, base, 316), b_at(s, base, 315)) == 1 && lbl_pair_ok(b_at(s, base, 317), b_at(s, base, 316)) == 1 && lbl_pair_ok(b_at(s, base, 318), b_at(s, base, 317)) == 1 && lbl_pair_ok(b_at(s, base, 319), b_at(s, base, 318)) == 1 && lbl_pair_ok(b_at(s, base, 320), b_at(s, base, 319)) == 1 && lbl_pair_ok(b_at(s, base, 321), b_at(s, base, 320)) == 1 && lbl_pair_ok(b_at(s, base, 322), b_at(s, base, 321)) == 1 && lbl_pair_ok(b_at(s, base, 323), b_at(s, base, 322)) == 1 && lbl_pair_ok(b_at(s, base, 324), b_at(s, base, 323)) == 1 && lbl_pair_ok(b_at(s, base, 325), b_at(s, base, 324)) == 1 && lbl_pair_ok(b_at(s, base, 326), b_at(s, base, 325)) == 1 && lbl_pair_ok(b_at(s, base, 327), b_at(s, base, 326)) == 1 && lbl_pair_ok(b_at(s, base, 328), b_at(s, base, 327)) == 1 && lbl_pair_ok(b_at(s, base, 329), b_at(s, base, 328)) == 1 && lbl_pair_ok(b_at(s, base, 330), b_at(s, base, 329)) == 1) ? 1 : 0;
fn lbl_g2(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 331), b_at(s, base, 330)) == 1 && lbl_pair_ok(b_at(s, base, 332), b_at(s, base, 331)) == 1 && lbl_pair_ok(b_at(s, base, 333), b_at(s, base, 332)) == 1 && lbl_pair_ok(b_at(s, base, 334), b_at(s, base, 333)) == 1 && lbl_pair_ok(b_at(s, base, 335), b_at(s, base, 334)) == 1 && lbl_pair_ok(b_at(s, base, 336), b_at(s, base, 335)) == 1 && lbl_pair_ok(b_at(s, base, 337), b_at(s, base, 336)) == 1 && lbl_pair_ok(b_at(s, base, 338), b_at(s, base, 337)) == 1 && lbl_pair_ok(b_at(s, base, 339), b_at(s, base, 338)) == 1 && lbl_pair_ok(b_at(s, base, 340), b_at(s, base, 339)) == 1 && lbl_pair_ok(b_at(s, base, 341), b_at(s, base, 340)) == 1 && lbl_pair_ok(b_at(s, base, 342), b_at(s, base, 341)) == 1 && lbl_pair_ok(b_at(s, base, 343), b_at(s, base, 342)) == 1 && lbl_pair_ok(b_at(s, base, 344), b_at(s, base, 343)) == 1 && lbl_pair_ok(b_at(s, base, 345), b_at(s, base, 344)) == 1 && lbl_pair_ok(b_at(s, base, 346), b_at(s, base, 345)) == 1) ? 1 : 0;
fn lbl_g3(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 347), b_at(s, base, 346)) == 1 && lbl_pair_ok(b_at(s, base, 348), b_at(s, base, 347)) == 1 && lbl_pair_ok(b_at(s, base, 349), b_at(s, base, 348)) == 1 && lbl_pair_ok(b_at(s, base, 350), b_at(s, base, 349)) == 1 && lbl_pair_ok(b_at(s, base, 351), b_at(s, base, 350)) == 1 && lbl_pair_ok(b_at(s, base, 352), b_at(s, base, 351)) == 1 && lbl_pair_ok(b_at(s, base, 353), b_at(s, base, 352)) == 1 && lbl_pair_ok(b_at(s, base, 354), b_at(s, base, 353)) == 1 && lbl_pair_ok(b_at(s, base, 355), b_at(s, base, 354)) == 1 && lbl_pair_ok(b_at(s, base, 356), b_at(s, base, 355)) == 1 && lbl_pair_ok(b_at(s, base, 357), b_at(s, base, 356)) == 1 && lbl_pair_ok(b_at(s, base, 358), b_at(s, base, 357)) == 1 && lbl_pair_ok(b_at(s, base, 359), b_at(s, base, 358)) == 1 && lbl_pair_ok(b_at(s, base, 360), b_at(s, base, 359)) == 1 && lbl_pair_ok(b_at(s, base, 361), b_at(s, base, 360)) == 1 && lbl_pair_ok(b_at(s, base, 362), b_at(s, base, 361)) == 1) ? 1 : 0;
fn lbl_g4(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 363), b_at(s, base, 362)) == 1 && lbl_pair_ok(b_at(s, base, 364), b_at(s, base, 363)) == 1 && lbl_pair_ok(b_at(s, base, 365), b_at(s, base, 364)) == 1 && lbl_pair_ok(b_at(s, base, 366), b_at(s, base, 365)) == 1 && lbl_pair_ok(b_at(s, base, 367), b_at(s, base, 366)) == 1 && lbl_pair_ok(b_at(s, base, 368), b_at(s, base, 367)) == 1 && lbl_pair_ok(b_at(s, base, 369), b_at(s, base, 368)) == 1 && lbl_pair_ok(b_at(s, base, 370), b_at(s, base, 369)) == 1 && lbl_pair_ok(b_at(s, base, 371), b_at(s, base, 370)) == 1 && lbl_pair_ok(b_at(s, base, 372), b_at(s, base, 371)) == 1 && lbl_pair_ok(b_at(s, base, 373), b_at(s, base, 372)) == 1 && lbl_pair_ok(b_at(s, base, 374), b_at(s, base, 373)) == 1 && lbl_pair_ok(b_at(s, base, 375), b_at(s, base, 374)) == 1 && lbl_pair_ok(b_at(s, base, 376), b_at(s, base, 375)) == 1 && lbl_pair_ok(b_at(s, base, 377), b_at(s, base, 376)) == 1 && lbl_pair_ok(b_at(s, base, 378), b_at(s, base, 377)) == 1) ? 1 : 0;
fn lbl_g5(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 379), b_at(s, base, 378)) == 1 && lbl_pair_ok(b_at(s, base, 380), b_at(s, base, 379)) == 1 && lbl_pair_ok(b_at(s, base, 381), b_at(s, base, 380)) == 1 && lbl_pair_ok(b_at(s, base, 382), b_at(s, base, 381)) == 1 && lbl_pair_ok(b_at(s, base, 383), b_at(s, base, 382)) == 1 && lbl_pair_ok(b_at(s, base, 384), b_at(s, base, 383)) == 1 && lbl_pair_ok(b_at(s, base, 385), b_at(s, base, 384)) == 1 && lbl_pair_ok(b_at(s, base, 386), b_at(s, base, 385)) == 1 && lbl_pair_ok(b_at(s, base, 387), b_at(s, base, 386)) == 1 && lbl_pair_ok(b_at(s, base, 388), b_at(s, base, 387)) == 1 && lbl_pair_ok(b_at(s, base, 389), b_at(s, base, 388)) == 1 && lbl_pair_ok(b_at(s, base, 390), b_at(s, base, 389)) == 1 && lbl_pair_ok(b_at(s, base, 391), b_at(s, base, 390)) == 1 && lbl_pair_ok(b_at(s, base, 392), b_at(s, base, 391)) == 1 && lbl_pair_ok(b_at(s, base, 393), b_at(s, base, 392)) == 1 && lbl_pair_ok(b_at(s, base, 394), b_at(s, base, 393)) == 1) ? 1 : 0;
fn lbl_g6(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 395), b_at(s, base, 394)) == 1 && lbl_pair_ok(b_at(s, base, 396), b_at(s, base, 395)) == 1 && lbl_pair_ok(b_at(s, base, 397), b_at(s, base, 396)) == 1 && lbl_pair_ok(b_at(s, base, 398), b_at(s, base, 397)) == 1 && lbl_pair_ok(b_at(s, base, 399), b_at(s, base, 398)) == 1 && lbl_pair_ok(b_at(s, base, 400), b_at(s, base, 399)) == 1 && lbl_pair_ok(b_at(s, base, 401), b_at(s, base, 400)) == 1 && lbl_pair_ok(b_at(s, base, 402), b_at(s, base, 401)) == 1 && lbl_pair_ok(b_at(s, base, 403), b_at(s, base, 402)) == 1 && lbl_pair_ok(b_at(s, base, 404), b_at(s, base, 403)) == 1 && lbl_pair_ok(b_at(s, base, 405), b_at(s, base, 404)) == 1 && lbl_pair_ok(b_at(s, base, 406), b_at(s, base, 405)) == 1 && lbl_pair_ok(b_at(s, base, 407), b_at(s, base, 406)) == 1 && lbl_pair_ok(b_at(s, base, 408), b_at(s, base, 407)) == 1 && lbl_pair_ok(b_at(s, base, 409), b_at(s, base, 408)) == 1 && lbl_pair_ok(b_at(s, base, 410), b_at(s, base, 409)) == 1) ? 1 : 0;
fn lbl_g7(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 411), b_at(s, base, 410)) == 1 && lbl_pair_ok(b_at(s, base, 412), b_at(s, base, 411)) == 1 && lbl_pair_ok(b_at(s, base, 413), b_at(s, base, 412)) == 1 && lbl_pair_ok(b_at(s, base, 414), b_at(s, base, 413)) == 1 && lbl_pair_ok(b_at(s, base, 415), b_at(s, base, 414)) == 1 && lbl_pair_ok(b_at(s, base, 416), b_at(s, base, 415)) == 1 && lbl_pair_ok(b_at(s, base, 417), b_at(s, base, 416)) == 1 && lbl_pair_ok(b_at(s, base, 418), b_at(s, base, 417)) == 1 && lbl_pair_ok(b_at(s, base, 419), b_at(s, base, 418)) == 1 && lbl_pair_ok(b_at(s, base, 420), b_at(s, base, 419)) == 1 && lbl_pair_ok(b_at(s, base, 421), b_at(s, base, 420)) == 1 && lbl_pair_ok(b_at(s, base, 422), b_at(s, base, 421)) == 1 && lbl_pair_ok(b_at(s, base, 423), b_at(s, base, 422)) == 1 && lbl_pair_ok(b_at(s, base, 424), b_at(s, base, 423)) == 1 && lbl_pair_ok(b_at(s, base, 425), b_at(s, base, 424)) == 1 && lbl_pair_ok(b_at(s, base, 426), b_at(s, base, 425)) == 1) ? 1 : 0;
fn lbl_g8(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 427), b_at(s, base, 426)) == 1 && lbl_pair_ok(b_at(s, base, 428), b_at(s, base, 427)) == 1 && lbl_pair_ok(b_at(s, base, 429), b_at(s, base, 428)) == 1 && lbl_pair_ok(b_at(s, base, 430), b_at(s, base, 429)) == 1 && lbl_pair_ok(b_at(s, base, 431), b_at(s, base, 430)) == 1 && lbl_pair_ok(b_at(s, base, 432), b_at(s, base, 431)) == 1 && lbl_pair_ok(b_at(s, base, 433), b_at(s, base, 432)) == 1 && lbl_pair_ok(b_at(s, base, 434), b_at(s, base, 433)) == 1 && lbl_pair_ok(b_at(s, base, 435), b_at(s, base, 434)) == 1 && lbl_pair_ok(b_at(s, base, 436), b_at(s, base, 435)) == 1 && lbl_pair_ok(b_at(s, base, 437), b_at(s, base, 436)) == 1 && lbl_pair_ok(b_at(s, base, 438), b_at(s, base, 437)) == 1 && lbl_pair_ok(b_at(s, base, 439), b_at(s, base, 438)) == 1 && lbl_pair_ok(b_at(s, base, 440), b_at(s, base, 439)) == 1 && lbl_pair_ok(b_at(s, base, 441), b_at(s, base, 440)) == 1 && lbl_pair_ok(b_at(s, base, 442), b_at(s, base, 441)) == 1) ? 1 : 0;
fn lbl_g9(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 443), b_at(s, base, 442)) == 1 && lbl_pair_ok(b_at(s, base, 444), b_at(s, base, 443)) == 1 && lbl_pair_ok(b_at(s, base, 445), b_at(s, base, 444)) == 1 && lbl_pair_ok(b_at(s, base, 446), b_at(s, base, 445)) == 1 && lbl_pair_ok(b_at(s, base, 447), b_at(s, base, 446)) == 1 && lbl_pair_ok(b_at(s, base, 448), b_at(s, base, 447)) == 1 && lbl_pair_ok(b_at(s, base, 449), b_at(s, base, 448)) == 1 && lbl_pair_ok(b_at(s, base, 450), b_at(s, base, 449)) == 1 && lbl_pair_ok(b_at(s, base, 451), b_at(s, base, 450)) == 1 && lbl_pair_ok(b_at(s, base, 452), b_at(s, base, 451)) == 1 && lbl_pair_ok(b_at(s, base, 453), b_at(s, base, 452)) == 1 && lbl_pair_ok(b_at(s, base, 454), b_at(s, base, 453)) == 1 && lbl_pair_ok(b_at(s, base, 455), b_at(s, base, 454)) == 1 && lbl_pair_ok(b_at(s, base, 456), b_at(s, base, 455)) == 1 && lbl_pair_ok(b_at(s, base, 457), b_at(s, base, 456)) == 1 && lbl_pair_ok(b_at(s, base, 458), b_at(s, base, 457)) == 1) ? 1 : 0;
fn lbl_g10(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 459), b_at(s, base, 458)) == 1 && lbl_pair_ok(b_at(s, base, 460), b_at(s, base, 459)) == 1 && lbl_pair_ok(b_at(s, base, 461), b_at(s, base, 460)) == 1 && lbl_pair_ok(b_at(s, base, 462), b_at(s, base, 461)) == 1 && lbl_pair_ok(b_at(s, base, 463), b_at(s, base, 462)) == 1 && lbl_pair_ok(b_at(s, base, 464), b_at(s, base, 463)) == 1 && lbl_pair_ok(b_at(s, base, 465), b_at(s, base, 464)) == 1 && lbl_pair_ok(b_at(s, base, 466), b_at(s, base, 465)) == 1 && lbl_pair_ok(b_at(s, base, 467), b_at(s, base, 466)) == 1 && lbl_pair_ok(b_at(s, base, 468), b_at(s, base, 467)) == 1 && lbl_pair_ok(b_at(s, base, 469), b_at(s, base, 468)) == 1 && lbl_pair_ok(b_at(s, base, 470), b_at(s, base, 469)) == 1 && lbl_pair_ok(b_at(s, base, 471), b_at(s, base, 470)) == 1 && lbl_pair_ok(b_at(s, base, 472), b_at(s, base, 471)) == 1 && lbl_pair_ok(b_at(s, base, 473), b_at(s, base, 472)) == 1 && lbl_pair_ok(b_at(s, base, 474), b_at(s, base, 473)) == 1) ? 1 : 0;
fn lbl_g11(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 475), b_at(s, base, 474)) == 1 && lbl_pair_ok(b_at(s, base, 476), b_at(s, base, 475)) == 1 && lbl_pair_ok(b_at(s, base, 477), b_at(s, base, 476)) == 1 && lbl_pair_ok(b_at(s, base, 478), b_at(s, base, 477)) == 1 && lbl_pair_ok(b_at(s, base, 479), b_at(s, base, 478)) == 1 && lbl_pair_ok(b_at(s, base, 480), b_at(s, base, 479)) == 1 && lbl_pair_ok(b_at(s, base, 481), b_at(s, base, 480)) == 1 && lbl_pair_ok(b_at(s, base, 482), b_at(s, base, 481)) == 1 && lbl_pair_ok(b_at(s, base, 483), b_at(s, base, 482)) == 1 && lbl_pair_ok(b_at(s, base, 484), b_at(s, base, 483)) == 1 && lbl_pair_ok(b_at(s, base, 485), b_at(s, base, 484)) == 1 && lbl_pair_ok(b_at(s, base, 486), b_at(s, base, 485)) == 1 && lbl_pair_ok(b_at(s, base, 487), b_at(s, base, 486)) == 1 && lbl_pair_ok(b_at(s, base, 488), b_at(s, base, 487)) == 1 && lbl_pair_ok(b_at(s, base, 489), b_at(s, base, 488)) == 1 && lbl_pair_ok(b_at(s, base, 490), b_at(s, base, 489)) == 1) ? 1 : 0;
fn lbl_g12(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 491), b_at(s, base, 490)) == 1 && lbl_pair_ok(b_at(s, base, 492), b_at(s, base, 491)) == 1 && lbl_pair_ok(b_at(s, base, 493), b_at(s, base, 492)) == 1 && lbl_pair_ok(b_at(s, base, 494), b_at(s, base, 493)) == 1 && lbl_pair_ok(b_at(s, base, 495), b_at(s, base, 494)) == 1 && lbl_pair_ok(b_at(s, base, 496), b_at(s, base, 495)) == 1 && lbl_pair_ok(b_at(s, base, 497), b_at(s, base, 496)) == 1 && lbl_pair_ok(b_at(s, base, 498), b_at(s, base, 497)) == 1 && lbl_pair_ok(b_at(s, base, 499), b_at(s, base, 498)) == 1 && lbl_pair_ok(b_at(s, base, 500), b_at(s, base, 499)) == 1 && lbl_pair_ok(b_at(s, base, 501), b_at(s, base, 500)) == 1 && lbl_pair_ok(b_at(s, base, 502), b_at(s, base, 501)) == 1 && lbl_pair_ok(b_at(s, base, 503), b_at(s, base, 502)) == 1 && lbl_pair_ok(b_at(s, base, 504), b_at(s, base, 503)) == 1 && lbl_pair_ok(b_at(s, base, 505), b_at(s, base, 504)) == 1 && lbl_pair_ok(b_at(s, base, 506), b_at(s, base, 505)) == 1) ? 1 : 0;
fn lbl_g13(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 507), b_at(s, base, 506)) == 1 && lbl_pair_ok(b_at(s, base, 508), b_at(s, base, 507)) == 1 && lbl_pair_ok(b_at(s, base, 509), b_at(s, base, 508)) == 1 && lbl_pair_ok(b_at(s, base, 510), b_at(s, base, 509)) == 1 && lbl_pair_ok(b_at(s, base, 511), b_at(s, base, 510)) == 1 && lbl_pair_ok(b_at(s, base, 512), b_at(s, base, 511)) == 1 && lbl_pair_ok(b_at(s, base, 513), b_at(s, base, 512)) == 1 && lbl_pair_ok(b_at(s, base, 514), b_at(s, base, 513)) == 1 && lbl_pair_ok(b_at(s, base, 515), b_at(s, base, 514)) == 1 && lbl_pair_ok(b_at(s, base, 516), b_at(s, base, 515)) == 1 && lbl_pair_ok(b_at(s, base, 517), b_at(s, base, 516)) == 1 && lbl_pair_ok(b_at(s, base, 518), b_at(s, base, 517)) == 1 && lbl_pair_ok(b_at(s, base, 519), b_at(s, base, 518)) == 1 && lbl_pair_ok(b_at(s, base, 520), b_at(s, base, 519)) == 1 && lbl_pair_ok(b_at(s, base, 521), b_at(s, base, 520)) == 1 && lbl_pair_ok(b_at(s, base, 522), b_at(s, base, 521)) == 1) ? 1 : 0;
fn lbl_g14(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 523), b_at(s, base, 522)) == 1 && lbl_pair_ok(b_at(s, base, 524), b_at(s, base, 523)) == 1 && lbl_pair_ok(b_at(s, base, 525), b_at(s, base, 524)) == 1 && lbl_pair_ok(b_at(s, base, 526), b_at(s, base, 525)) == 1 && lbl_pair_ok(b_at(s, base, 527), b_at(s, base, 526)) == 1 && lbl_pair_ok(b_at(s, base, 528), b_at(s, base, 527)) == 1 && lbl_pair_ok(b_at(s, base, 529), b_at(s, base, 528)) == 1 && lbl_pair_ok(b_at(s, base, 530), b_at(s, base, 529)) == 1 && lbl_pair_ok(b_at(s, base, 531), b_at(s, base, 530)) == 1 && lbl_pair_ok(b_at(s, base, 532), b_at(s, base, 531)) == 1 && lbl_pair_ok(b_at(s, base, 533), b_at(s, base, 532)) == 1 && lbl_pair_ok(b_at(s, base, 534), b_at(s, base, 533)) == 1 && lbl_pair_ok(b_at(s, base, 535), b_at(s, base, 534)) == 1 && lbl_pair_ok(b_at(s, base, 536), b_at(s, base, 535)) == 1 && lbl_pair_ok(b_at(s, base, 537), b_at(s, base, 536)) == 1 && lbl_pair_ok(b_at(s, base, 538), b_at(s, base, 537)) == 1) ? 1 : 0;
fn lbl_g15(s:ints, base:int) -> int = (lbl_pair_ok(b_at(s, base, 539), b_at(s, base, 538)) == 1 && lbl_pair_ok(b_at(s, base, 540), b_at(s, base, 539)) == 1 && lbl_pair_ok(b_at(s, base, 541), b_at(s, base, 540)) == 1 && lbl_pair_ok(b_at(s, base, 542), b_at(s, base, 541)) == 1 && lbl_pair_ok(b_at(s, base, 543), b_at(s, base, 542)) == 1 && lbl_pair_ok(b_at(s, base, 544), b_at(s, base, 543)) == 1 && lbl_pair_ok(b_at(s, base, 545), b_at(s, base, 544)) == 1 && lbl_pair_ok(b_at(s, base, 546), b_at(s, base, 545)) == 1 && lbl_pair_ok(b_at(s, base, 547), b_at(s, base, 546)) == 1 && lbl_pair_ok(b_at(s, base, 548), b_at(s, base, 547)) == 1 && lbl_pair_ok(b_at(s, base, 549), b_at(s, base, 548)) == 1 && lbl_pair_ok(b_at(s, base, 550), b_at(s, base, 549)) == 1 && lbl_pair_ok(b_at(s, base, 551), b_at(s, base, 550)) == 1 && lbl_pair_ok(b_at(s, base, 552), b_at(s, base, 551)) == 1 && lbl_pair_ok(b_at(s, base, 553), b_at(s, base, 552)) == 1 && lbl_pair_ok(b_at(s, base, 554), b_at(s, base, 553)) == 1) ? 1 : 0;
fn check_label(s:ints, base:int) -> int = (lbl_g0(s, base) == 1 && lbl_g1(s, base) == 1 && lbl_g2(s, base) == 1 && lbl_g3(s, base) == 1 && lbl_g4(s, base) == 1 && lbl_g5(s, base) == 1 && lbl_g6(s, base) == 1 && lbl_g7(s, base) == 1 && lbl_g8(s, base) == 1 && lbl_g9(s, base) == 1 && lbl_g10(s, base) == 1 && lbl_g11(s, base) == 1 && lbl_g12(s, base) == 1 && lbl_g13(s, base) == 1 && lbl_g14(s, base) == 1 && lbl_g15(s, base) == 1) ? 0 : 15;

fn check_btrfs_levels_label(s:ints, base:int) -> int =
  (b_at(s, base, 198) > 7 || b_at(s, base, 199) > 7 || b_at(s, base, 200) > 7) ? 14 :
  check_label(s, base);

fn check_btrfs_geom(s:ints, base:int) -> int =
  (u32_pow2_rank(le16(s, base, 144), le16(s, base, 146)) == 0) ? 8 :
  (u32_pow2_rank(le16(s, base, 148), le16(s, base, 150)) == 0 ? 9 :
  (u32_pow2_rank(le16(s, base, 148), le16(s, base, 150)) < u32_pow2_rank(le16(s, base, 144), le16(s, base, 146)) ? 10 :
  ((le16(s, base, 156) != 4096 || le16(s, base, 158) != 0) ? 11 :
  (le16(s, base, 196) > 3 ? 12 :
  ((le16(s, base, 162) != 0 || le16(s, base, 160) > 2048) ? 13 :
  check_btrfs_levels_label(s, base))))));

fn check_btrfs_counts(s:ints, base:int) -> int =
  (u64_is_zero(s, base, 72) == 1) ? 3 :
  ((u64_is_zero(s, base, 48) == 1 || u64_is_zero(s, base, 80) == 1 || u64_is_zero(s, base, 88) == 1) ? 4 :
  (u64_is_zero(s, base, 112) == 1 ? 5 :
  (u64_gt(s, base, 120, 112) == 1 ? 6 :
  ((u64_is_zero(s, base, 136) == 1 || le16(s, base, 142) != 0 || le16(s, base, 140) != 0 || le16(s, base, 138) != 0 || le16(s, base, 136) > 1024) ? 7 :
  check_btrfs_geom(s, base)))));

fn check_btrfs_magic(s:ints, base:int) -> int =
  (b_at(s, base, 64) == 95 && b_at(s, base, 65) == 66 && b_at(s, base, 66) == 72 && b_at(s, base, 67) == 82 &&
   b_at(s, base, 68) == 102 && b_at(s, base, 69) == 83 && b_at(s, base, 70) == 95 && b_at(s, base, 71) == 77) ? 1 : 0;

fn verify_btrfs(s:ints, base:int, buf_len:int) -> int =
  (buf_len < 555) ? 1 :
  (check_btrfs_magic(s, base) == 0 ? 2 :
  check_btrfs_counts(s, base));

fn record_res_b(s:ints, i:int, ok:int) -> ints =
  w(w(w(s, 7700 + i, ok), 7938, r(s, 7938) + ok), 7939, r(s, 7939) + (1 - ok));

fn record_res(s:ints, i:int, got:int, exp:int) -> ints =
  record_res_b(w(s, 7600 + i, got), i, (got == exp) ? 1 : 0);

fn init_base(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 50, 1), 64, 95), 65, 66), 66, 72), 67, 82), 68, 102), 69, 83), 70, 95), 71, 77), 72, 10), 82, 16), 90, 32), 115, 64), 122, 1), 136, 1), 145, 16), 149, 64), 157, 16), 160, 129), 198, 1), 199, 1), 299, 98), 300, 116), 301, 114), 302, 102), 303, 115), 304, 48);
fn patch_1(s:ints) -> ints = s;
fn restore_1(s:ints) -> ints = s;
fn run_c1(s:ints) -> ints = record_res(s, 0, verify_btrfs(s, 0, 555), 0);
fn step_1(s:ints) -> ints = restore_1(run_c1(patch_1(s)));
fn patch_2(s:ints) -> ints = w(s, 196, 1);
fn restore_2(s:ints) -> ints = w(s, 196, 0);
fn run_c2(s:ints) -> ints = record_res(s, 1, verify_btrfs(s, 0, 555), 0);
fn step_2(s:ints) -> ints = restore_2(run_c2(patch_2(s)));
fn patch_3(s:ints) -> ints = w(s, 196, 2);
fn restore_3(s:ints) -> ints = w(s, 196, 0);
fn run_c3(s:ints) -> ints = record_res(s, 2, verify_btrfs(s, 0, 555), 0);
fn step_3(s:ints) -> ints = restore_3(run_c3(patch_3(s)));
fn patch_4(s:ints) -> ints = w(s, 196, 3);
fn restore_4(s:ints) -> ints = w(s, 196, 0);
fn run_c4(s:ints) -> ints = record_res(s, 3, verify_btrfs(s, 0, 555), 0);
fn step_4(s:ints) -> ints = restore_4(run_c4(patch_4(s)));
fn patch_5(s:ints) -> ints = w(w(s, 145, 32), 149, 32);
fn restore_5(s:ints) -> ints = w(w(s, 145, 16), 149, 64);
fn run_c5(s:ints) -> ints = record_res(s, 4, verify_btrfs(s, 0, 555), 0);
fn step_5(s:ints) -> ints = restore_5(run_c5(patch_5(s)));
fn patch_6(s:ints) -> ints = w(s, 145, 64);
fn restore_6(s:ints) -> ints = w(s, 145, 16);
fn run_c6(s:ints) -> ints = record_res(s, 5, verify_btrfs(s, 0, 555), 0);
fn step_6(s:ints) -> ints = restore_6(run_c6(patch_6(s)));
fn patch_7(s:ints) -> ints = w(w(s, 145, 128), 149, 128);
fn restore_7(s:ints) -> ints = w(w(s, 145, 16), 149, 64);
fn run_c7(s:ints) -> ints = record_res(s, 6, verify_btrfs(s, 0, 555), 0);
fn step_7(s:ints) -> ints = restore_7(run_c7(patch_7(s)));
fn patch_8(s:ints) -> ints = w(w(w(w(s, 145, 0), 146, 1), 149, 0), 150, 1);
fn restore_8(s:ints) -> ints = w(w(w(w(s, 145, 16), 146, 0), 149, 64), 150, 0);
fn run_c8(s:ints) -> ints = record_res(s, 7, verify_btrfs(s, 0, 555), 0);
fn step_8(s:ints) -> ints = restore_8(run_c8(patch_8(s)));
fn patch_9(s:ints) -> ints = w(w(s, 149, 0), 150, 1);
fn restore_9(s:ints) -> ints = w(w(s, 149, 64), 150, 0);
fn run_c9(s:ints) -> ints = record_res(s, 8, verify_btrfs(s, 0, 555), 0);
fn step_9(s:ints) -> ints = restore_9(run_c9(patch_9(s)));
fn patch_10(s:ints) -> ints = w(s, 160, 0);
fn restore_10(s:ints) -> ints = w(s, 160, 129);
fn run_c10(s:ints) -> ints = record_res(s, 9, verify_btrfs(s, 0, 555), 0);
fn step_10(s:ints) -> ints = restore_10(run_c10(patch_10(s)));
fn patch_11(s:ints) -> ints = w(w(s, 160, 0), 161, 8);
fn restore_11(s:ints) -> ints = w(w(s, 160, 129), 161, 0);
fn run_c11(s:ints) -> ints = record_res(s, 10, verify_btrfs(s, 0, 555), 0);
fn step_11(s:ints) -> ints = restore_11(run_c11(patch_11(s)));
fn patch_12(s:ints) -> ints = w(w(s, 136, 0), 137, 4);
fn restore_12(s:ints) -> ints = w(w(s, 136, 1), 137, 0);
fn run_c12(s:ints) -> ints = record_res(s, 11, verify_btrfs(s, 0, 555), 0);
fn step_12(s:ints) -> ints = restore_12(run_c12(patch_12(s)));
fn patch_13(s:ints) -> ints = w(w(s, 122, 0), 123, 64);
fn restore_13(s:ints) -> ints = w(w(s, 122, 1), 123, 0);
fn run_c13(s:ints) -> ints = record_res(s, 12, verify_btrfs(s, 0, 555), 0);
fn step_13(s:ints) -> ints = restore_13(run_c13(patch_13(s)));
fn patch_14(s:ints) -> ints = w(s, 122, 0);
fn restore_14(s:ints) -> ints = w(s, 122, 1);
fn run_c14(s:ints) -> ints = record_res(s, 13, verify_btrfs(s, 0, 555), 0);
fn step_14(s:ints) -> ints = restore_14(run_c14(patch_14(s)));
fn patch_15(s:ints) -> ints = w(w(w(s, 198, 7), 199, 7), 200, 7);
fn restore_15(s:ints) -> ints = w(w(w(s, 198, 1), 199, 1), 200, 0);
fn run_c15(s:ints) -> ints = record_res(s, 14, verify_btrfs(s, 0, 555), 0);
fn step_15(s:ints) -> ints = restore_15(run_c15(patch_15(s)));
fn patch_16(s:ints) -> ints = w(w(w(w(w(w(s, 299, 0), 300, 0), 301, 0), 302, 0), 303, 0), 304, 0);
fn restore_16(s:ints) -> ints = w(w(w(w(w(w(s, 299, 98), 300, 116), 301, 114), 302, 102), 303, 115), 304, 48);
fn run_c16(s:ints) -> ints = record_res(s, 15, verify_btrfs(s, 0, 555), 0);
fn step_16(s:ints) -> ints = restore_16(run_c16(patch_16(s)));
fn patch_17(s:ints) -> ints = w(w(w(w(s, 299, 32), 300, 126), 301, 111), 302, 107);
fn restore_17(s:ints) -> ints = w(w(w(w(s, 299, 98), 300, 116), 301, 114), 302, 102);
fn run_c17(s:ints) -> ints = record_res(s, 16, verify_btrfs(s, 0, 555), 0);
fn step_17(s:ints) -> ints = restore_17(run_c17(patch_17(s)));
fn patch_18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 299, 65), 300, 65), 301, 65), 302, 65), 303, 65), 304, 65), 305, 65), 306, 65), 307, 65), 308, 65), 309, 65), 310, 65), 311, 65), 312, 65), 313, 65), 314, 65), 315, 65), 316, 65), 317, 65), 318, 65), 319, 65), 320, 65), 321, 65), 322, 65), 323, 65), 324, 65), 325, 65), 326, 65), 327, 65), 328, 65), 329, 65), 330, 65), 331, 65), 332, 65), 333, 65), 334, 65), 335, 65), 336, 65), 337, 65), 338, 65), 339, 65), 340, 65), 341, 65), 342, 65), 343, 65), 344, 65), 345, 65), 346, 65), 347, 65), 348, 65), 349, 65), 350, 65), 351, 65), 352, 65), 353, 65), 354, 65), 355, 65), 356, 65), 357, 65), 358, 65), 359, 65), 360, 65), 361, 65), 362, 65), 363, 65), 364, 65), 365, 65), 366, 65), 367, 65), 368, 65), 369, 65), 370, 65), 371, 65), 372, 65), 373, 65), 374, 65), 375, 65), 376, 65), 377, 65), 378, 65), 379, 65), 380, 65), 381, 65), 382, 65), 383, 65), 384, 65), 385, 65), 386, 65), 387, 65), 388, 65), 389, 65), 390, 65), 391, 65), 392, 65), 393, 65), 394, 65), 395, 65), 396, 65), 397, 65), 398, 65), 399, 65), 400, 65), 401, 65), 402, 65), 403, 65), 404, 65), 405, 65), 406, 65), 407, 65), 408, 65), 409, 65), 410, 65), 411, 65), 412, 65), 413, 65), 414, 65), 415, 65), 416, 65), 417, 65), 418, 65), 419, 65), 420, 65), 421, 65), 422, 65), 423, 65), 424, 65), 425, 65), 426, 65), 427, 65), 428, 65), 429, 65), 430, 65), 431, 65), 432, 65), 433, 65), 434, 65), 435, 65), 436, 65), 437, 65), 438, 65), 439, 65), 440, 65), 441, 65), 442, 65), 443, 65), 444, 65), 445, 65), 446, 65), 447, 65), 448, 65), 449, 65), 450, 65), 451, 65), 452, 65), 453, 65), 454, 65), 455, 65), 456, 65), 457, 65), 458, 65), 459, 65), 460, 65), 461, 65), 462, 65), 463, 65), 464, 65), 465, 65), 466, 65), 467, 65), 468, 65), 469, 65), 470, 65), 471, 65), 472, 65), 473, 65), 474, 65), 475, 65), 476, 65), 477, 65), 478, 65), 479, 65), 480, 65), 481, 65), 482, 65), 483, 65), 484, 65), 485, 65), 486, 65), 487, 65), 488, 65), 489, 65), 490, 65), 491, 65), 492, 65), 493, 65), 494, 65), 495, 65), 496, 65), 497, 65), 498, 65), 499, 65), 500, 65), 501, 65), 502, 65), 503, 65), 504, 65), 505, 65), 506, 65), 507, 65), 508, 65), 509, 65), 510, 65), 511, 65), 512, 65), 513, 65), 514, 65), 515, 65), 516, 65), 517, 65), 518, 65), 519, 65), 520, 65), 521, 65), 522, 65), 523, 65), 524, 65), 525, 65), 526, 65), 527, 65), 528, 65), 529, 65), 530, 65), 531, 65), 532, 65), 533, 65), 534, 65), 535, 65), 536, 65), 537, 65), 538, 65), 539, 65), 540, 65), 541, 65), 542, 65), 543, 65), 544, 65), 545, 65), 546, 65), 547, 65), 548, 65), 549, 65), 550, 65), 551, 65), 552, 65), 553, 65), 554, 65);
fn restore_18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 299, 98), 300, 116), 301, 114), 302, 102), 303, 115), 304, 48), 305, 0), 306, 0), 307, 0), 308, 0), 309, 0), 310, 0), 311, 0), 312, 0), 313, 0), 314, 0), 315, 0), 316, 0), 317, 0), 318, 0), 319, 0), 320, 0), 321, 0), 322, 0), 323, 0), 324, 0), 325, 0), 326, 0), 327, 0), 328, 0), 329, 0), 330, 0), 331, 0), 332, 0), 333, 0), 334, 0), 335, 0), 336, 0), 337, 0), 338, 0), 339, 0), 340, 0), 341, 0), 342, 0), 343, 0), 344, 0), 345, 0), 346, 0), 347, 0), 348, 0), 349, 0), 350, 0), 351, 0), 352, 0), 353, 0), 354, 0), 355, 0), 356, 0), 357, 0), 358, 0), 359, 0), 360, 0), 361, 0), 362, 0), 363, 0), 364, 0), 365, 0), 366, 0), 367, 0), 368, 0), 369, 0), 370, 0), 371, 0), 372, 0), 373, 0), 374, 0), 375, 0), 376, 0), 377, 0), 378, 0), 379, 0), 380, 0), 381, 0), 382, 0), 383, 0), 384, 0), 385, 0), 386, 0), 387, 0), 388, 0), 389, 0), 390, 0), 391, 0), 392, 0), 393, 0), 394, 0), 395, 0), 396, 0), 397, 0), 398, 0), 399, 0), 400, 0), 401, 0), 402, 0), 403, 0), 404, 0), 405, 0), 406, 0), 407, 0), 408, 0), 409, 0), 410, 0), 411, 0), 412, 0), 413, 0), 414, 0), 415, 0), 416, 0), 417, 0), 418, 0), 419, 0), 420, 0), 421, 0), 422, 0), 423, 0), 424, 0), 425, 0), 426, 0), 427, 0), 428, 0), 429, 0), 430, 0), 431, 0), 432, 0), 433, 0), 434, 0), 435, 0), 436, 0), 437, 0), 438, 0), 439, 0), 440, 0), 441, 0), 442, 0), 443, 0), 444, 0), 445, 0), 446, 0), 447, 0), 448, 0), 449, 0), 450, 0), 451, 0), 452, 0), 453, 0), 454, 0), 455, 0), 456, 0), 457, 0), 458, 0), 459, 0), 460, 0), 461, 0), 462, 0), 463, 0), 464, 0), 465, 0), 466, 0), 467, 0), 468, 0), 469, 0), 470, 0), 471, 0), 472, 0), 473, 0), 474, 0), 475, 0), 476, 0), 477, 0), 478, 0), 479, 0), 480, 0), 481, 0), 482, 0), 483, 0), 484, 0), 485, 0), 486, 0), 487, 0), 488, 0), 489, 0), 490, 0), 491, 0), 492, 0), 493, 0), 494, 0), 495, 0), 496, 0), 497, 0), 498, 0), 499, 0), 500, 0), 501, 0), 502, 0), 503, 0), 504, 0), 505, 0), 506, 0), 507, 0), 508, 0), 509, 0), 510, 0), 511, 0), 512, 0), 513, 0), 514, 0), 515, 0), 516, 0), 517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 0), 523, 0), 524, 0), 525, 0), 526, 0), 527, 0), 528, 0), 529, 0), 530, 0), 531, 0), 532, 0), 533, 0), 534, 0), 535, 0), 536, 0), 537, 0), 538, 0), 539, 0), 540, 0), 541, 0), 542, 0), 543, 0), 544, 0), 545, 0), 546, 0), 547, 0), 548, 0), 549, 0), 550, 0), 551, 0), 552, 0), 553, 0), 554, 0);
fn run_c18(s:ints) -> ints = record_res(s, 17, verify_btrfs(s, 0, 555), 0);
fn step_18(s:ints) -> ints = restore_18(run_c18(patch_18(s)));
fn patch_19(s:ints) -> ints = w(w(w(w(s, 115, 0), 117, 5), 122, 0), 125, 4);
fn restore_19(s:ints) -> ints = w(w(w(w(s, 115, 64), 117, 0), 122, 1), 125, 0);
fn run_c19(s:ints) -> ints = record_res(s, 18, verify_btrfs(s, 0, 555), 0);
fn step_19(s:ints) -> ints = restore_19(run_c19(patch_19(s)));
fn patch_20(s:ints) -> ints = s;
fn restore_20(s:ints) -> ints = s;
fn run_c20(s:ints) -> ints = record_res(s, 19, verify_btrfs(s, 0, 554), 1);
fn step_20(s:ints) -> ints = restore_20(run_c20(patch_20(s)));
fn patch_21(s:ints) -> ints = s;
fn restore_21(s:ints) -> ints = s;
fn run_c21(s:ints) -> ints = record_res(s, 20, verify_btrfs(s, 0, 0), 1);
fn step_21(s:ints) -> ints = restore_21(run_c21(patch_21(s)));
fn patch_22(s:ints) -> ints = w(s, 64, 88);
fn restore_22(s:ints) -> ints = w(s, 64, 95);
fn run_c22(s:ints) -> ints = record_res(s, 21, verify_btrfs(s, 0, 555), 2);
fn step_22(s:ints) -> ints = restore_22(run_c22(patch_22(s)));
fn patch_23(s:ints) -> ints = w(s, 71, 0);
fn restore_23(s:ints) -> ints = w(s, 71, 77);
fn run_c23(s:ints) -> ints = record_res(s, 22, verify_btrfs(s, 0, 555), 2);
fn step_23(s:ints) -> ints = restore_23(run_c23(patch_23(s)));
fn patch_24(s:ints) -> ints = w(s, 72, 0);
fn restore_24(s:ints) -> ints = w(s, 72, 10);
fn run_c24(s:ints) -> ints = record_res(s, 23, verify_btrfs(s, 0, 555), 3);
fn step_24(s:ints) -> ints = restore_24(run_c24(patch_24(s)));
fn patch_25(s:ints) -> ints = w(s, 50, 0);
fn restore_25(s:ints) -> ints = w(s, 50, 1);
fn run_c25(s:ints) -> ints = record_res(s, 24, verify_btrfs(s, 0, 555), 4);
fn step_25(s:ints) -> ints = restore_25(run_c25(patch_25(s)));
fn patch_26(s:ints) -> ints = w(s, 82, 0);
fn restore_26(s:ints) -> ints = w(s, 82, 16);
fn run_c26(s:ints) -> ints = record_res(s, 25, verify_btrfs(s, 0, 555), 4);
fn step_26(s:ints) -> ints = restore_26(run_c26(patch_26(s)));
fn patch_27(s:ints) -> ints = w(s, 90, 0);
fn restore_27(s:ints) -> ints = w(s, 90, 32);
fn run_c27(s:ints) -> ints = record_res(s, 26, verify_btrfs(s, 0, 555), 4);
fn step_27(s:ints) -> ints = restore_27(run_c27(patch_27(s)));
fn patch_28(s:ints) -> ints = w(s, 115, 0);
fn restore_28(s:ints) -> ints = w(s, 115, 64);
fn run_c28(s:ints) -> ints = record_res(s, 27, verify_btrfs(s, 0, 555), 5);
fn step_28(s:ints) -> ints = restore_28(run_c28(patch_28(s)));
fn patch_29(s:ints) -> ints = w(w(w(s, 120, 1), 122, 0), 123, 64);
fn restore_29(s:ints) -> ints = w(w(w(s, 120, 0), 122, 1), 123, 0);
fn run_c29(s:ints) -> ints = record_res(s, 28, verify_btrfs(s, 0, 555), 6);
fn step_29(s:ints) -> ints = restore_29(run_c29(patch_29(s)));
fn patch_30(s:ints) -> ints = w(w(s, 122, 0), 125, 1);
fn restore_30(s:ints) -> ints = w(w(s, 122, 1), 125, 0);
fn run_c30(s:ints) -> ints = record_res(s, 29, verify_btrfs(s, 0, 555), 6);
fn step_30(s:ints) -> ints = restore_30(run_c30(patch_30(s)));
fn patch_31(s:ints) -> ints = w(s, 136, 0);
fn restore_31(s:ints) -> ints = w(s, 136, 1);
fn run_c31(s:ints) -> ints = record_res(s, 30, verify_btrfs(s, 0, 555), 7);
fn step_31(s:ints) -> ints = restore_31(run_c31(patch_31(s)));
fn patch_32(s:ints) -> ints = w(s, 137, 4);
fn restore_32(s:ints) -> ints = w(s, 137, 0);
fn run_c32(s:ints) -> ints = record_res(s, 31, verify_btrfs(s, 0, 555), 7);
fn step_32(s:ints) -> ints = restore_32(run_c32(patch_32(s)));
fn patch_33(s:ints) -> ints = w(s, 145, 8);
fn restore_33(s:ints) -> ints = w(s, 145, 16);
fn run_c33(s:ints) -> ints = record_res(s, 32, verify_btrfs(s, 0, 555), 8);
fn step_33(s:ints) -> ints = restore_33(run_c33(patch_33(s)));
fn patch_34(s:ints) -> ints = w(w(s, 145, 0), 146, 2);
fn restore_34(s:ints) -> ints = w(w(s, 145, 16), 146, 0);
fn run_c34(s:ints) -> ints = record_res(s, 33, verify_btrfs(s, 0, 555), 8);
fn step_34(s:ints) -> ints = restore_34(run_c34(patch_34(s)));
fn patch_35(s:ints) -> ints = w(s, 145, 48);
fn restore_35(s:ints) -> ints = w(s, 145, 16);
fn run_c35(s:ints) -> ints = record_res(s, 34, verify_btrfs(s, 0, 555), 8);
fn step_35(s:ints) -> ints = restore_35(run_c35(patch_35(s)));
fn patch_36(s:ints) -> ints = w(s, 149, 8);
fn restore_36(s:ints) -> ints = w(s, 149, 64);
fn run_c36(s:ints) -> ints = record_res(s, 35, verify_btrfs(s, 0, 555), 9);
fn step_36(s:ints) -> ints = restore_36(run_c36(patch_36(s)));
fn patch_37(s:ints) -> ints = w(w(s, 149, 0), 150, 2);
fn restore_37(s:ints) -> ints = w(w(s, 149, 64), 150, 0);
fn run_c37(s:ints) -> ints = record_res(s, 36, verify_btrfs(s, 0, 555), 9);
fn step_37(s:ints) -> ints = restore_37(run_c37(patch_37(s)));
fn patch_38(s:ints) -> ints = w(w(s, 145, 64), 149, 32);
fn restore_38(s:ints) -> ints = w(w(s, 145, 16), 149, 64);
fn run_c38(s:ints) -> ints = record_res(s, 37, verify_btrfs(s, 0, 555), 10);
fn step_38(s:ints) -> ints = restore_38(run_c38(patch_38(s)));
fn patch_39(s:ints) -> ints = w(s, 157, 32);
fn restore_39(s:ints) -> ints = w(s, 157, 16);
fn run_c39(s:ints) -> ints = record_res(s, 38, verify_btrfs(s, 0, 555), 11);
fn step_39(s:ints) -> ints = restore_39(run_c39(patch_39(s)));
fn patch_40(s:ints) -> ints = w(s, 157, 0);
fn restore_40(s:ints) -> ints = w(s, 157, 16);
fn run_c40(s:ints) -> ints = record_res(s, 39, verify_btrfs(s, 0, 555), 11);
fn step_40(s:ints) -> ints = restore_40(run_c40(patch_40(s)));
fn patch_41(s:ints) -> ints = w(s, 196, 4);
fn restore_41(s:ints) -> ints = w(s, 196, 0);
fn run_c41(s:ints) -> ints = record_res(s, 40, verify_btrfs(s, 0, 555), 12);
fn step_41(s:ints) -> ints = restore_41(run_c41(patch_41(s)));
fn patch_42(s:ints) -> ints = w(w(s, 196, 255), 197, 255);
fn restore_42(s:ints) -> ints = w(w(s, 196, 0), 197, 0);
fn run_c42(s:ints) -> ints = record_res(s, 41, verify_btrfs(s, 0, 555), 12);
fn step_42(s:ints) -> ints = restore_42(run_c42(patch_42(s)));
fn patch_43(s:ints) -> ints = w(w(s, 160, 1), 161, 8);
fn restore_43(s:ints) -> ints = w(w(s, 160, 129), 161, 0);
fn run_c43(s:ints) -> ints = record_res(s, 42, verify_btrfs(s, 0, 555), 13);
fn step_43(s:ints) -> ints = restore_43(run_c43(patch_43(s)));
fn patch_44(s:ints) -> ints = w(w(w(s, 160, 112), 161, 17), 162, 1);
fn restore_44(s:ints) -> ints = w(w(w(s, 160, 129), 161, 0), 162, 0);
fn run_c44(s:ints) -> ints = record_res(s, 43, verify_btrfs(s, 0, 555), 13);
fn step_44(s:ints) -> ints = restore_44(run_c44(patch_44(s)));
fn patch_45(s:ints) -> ints = w(s, 198, 8);
fn restore_45(s:ints) -> ints = w(s, 198, 1);
fn run_c45(s:ints) -> ints = record_res(s, 44, verify_btrfs(s, 0, 555), 14);
fn step_45(s:ints) -> ints = restore_45(run_c45(patch_45(s)));
fn patch_46(s:ints) -> ints = w(s, 199, 8);
fn restore_46(s:ints) -> ints = w(s, 199, 1);
fn run_c46(s:ints) -> ints = record_res(s, 45, verify_btrfs(s, 0, 555), 14);
fn step_46(s:ints) -> ints = restore_46(run_c46(patch_46(s)));
fn patch_47(s:ints) -> ints = w(s, 200, 8);
fn restore_47(s:ints) -> ints = w(s, 200, 0);
fn run_c47(s:ints) -> ints = record_res(s, 46, verify_btrfs(s, 0, 555), 14);
fn step_47(s:ints) -> ints = restore_47(run_c47(patch_47(s)));
fn patch_48(s:ints) -> ints = w(s, 300, 10);
fn restore_48(s:ints) -> ints = w(s, 300, 116);
fn run_c48(s:ints) -> ints = record_res(s, 47, verify_btrfs(s, 0, 555), 15);
fn step_48(s:ints) -> ints = restore_48(run_c48(patch_48(s)));
fn patch_49(s:ints) -> ints = w(s, 300, 31);
fn restore_49(s:ints) -> ints = w(s, 300, 116);
fn run_c49(s:ints) -> ints = record_res(s, 48, verify_btrfs(s, 0, 555), 15);
fn step_49(s:ints) -> ints = restore_49(run_c49(patch_49(s)));
fn patch_50(s:ints) -> ints = w(s, 300, 127);
fn restore_50(s:ints) -> ints = w(s, 300, 116);
fn run_c50(s:ints) -> ints = record_res(s, 49, verify_btrfs(s, 0, 555), 15);
fn step_50(s:ints) -> ints = restore_50(run_c50(patch_50(s)));
fn patch_51(s:ints) -> ints = w(s, 310, 88);
fn restore_51(s:ints) -> ints = w(s, 310, 0);
fn run_c51(s:ints) -> ints = record_res(s, 50, verify_btrfs(s, 0, 555), 15);
fn step_51(s:ints) -> ints = restore_51(run_c51(patch_51(s)));
fn grp_0(s:ints) -> ints = step_10(step_9(step_8(step_7(step_6(step_5(step_4(step_3(step_2(step_1(s))))))))));
fn grp_1(s:ints) -> ints = step_20(step_19(step_18(step_17(step_16(step_15(step_14(step_13(step_12(step_11(s))))))))));
fn grp_2(s:ints) -> ints = step_30(step_29(step_28(step_27(step_26(step_25(step_24(step_23(step_22(step_21(s))))))))));
fn grp_3(s:ints) -> ints = step_40(step_39(step_38(step_37(step_36(step_35(step_34(step_33(step_32(step_31(s))))))))));
fn grp_4(s:ints) -> ints = step_50(step_49(step_48(step_47(step_46(step_45(step_44(step_43(step_42(step_41(s))))))))));
fn grp_5(s:ints) -> ints = step_51(s);

fn finalize(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 0 : 1), 7937, 51), 7940, 15), 7941, 1), 7942, 1112822342), 7943, 1);

fn run_all(s:ints) -> ints = finalize(grp_5(grp_4(grp_3(grp_2(grp_1(grp_0(s)))))));

fn main(s:ints) -> ints = run_all(init_base(w(w(s, 7938, 0), 7939, 0)));
