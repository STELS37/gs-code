import "std/slice.gs"

/// Search after long shared prefixes, a common case in repetitive text.
effect(mmap) fn slice_substring_repeated(p:int) -> int =
  let h = p in
  let n = p + 512 in
  let st = p + 768 in
  let _a = bslice_fill(h, 0, 160, 97) in
  let _b = bslice_set_u8(h + (_a & 0), 160, 98) in
  let _c = bslice_fill(n + (_b & 0), 0, 32, 97) in
  let _d = bslice_set_u8(n + (_c & 0), 32, 98) in
  bslice_find_sub(h + (_d & 0), 161, n, 33, st) != 128 ? 1 :
  let _e = bslice_set_u8(h, 160, 97) in
  bslice_find_sub(h + (_e & 0), 161, n, 33, st) != (0 - 1) ? 2 : 0;

/// Stage up to eight bytes of haystack and needle in caller scratch.
effect(mmap) fn slice_substring_case(p:int, h:int, hlen:int, n:int, nlen:int) -> int =
  let _h = bslice_put_u64_le(p, 0, h) in
  let _n = bslice_put_u64_le(p + 512 + (_h & 0), 0, n) in
  bslice_find_sub(p + (_n & 0), hlen, p + 512, nlen, p + 768);

/// Verify first-occurrence and length boundaries, including embedded NUL data.
effect(mmap) fn slice_substring_edges(p:int) -> int =
  // "abcabc" / "abc"
  slice_substring_case(p, 109274191848033, 6, 6513249, 3) != 0 ? 3 :
  // "xabcabc" / "abc"
  slice_substring_case(p, 27974193113096568, 7, 6513249, 3) != 1 ? 4 :
  // "aabaaab" / "aaab"
  slice_substring_case(p, 27691618591203681, 7, 1650549089, 4) != 3 ? 5 :
  // "abc" / "abc"
  slice_substring_case(p, 6513249, 3, 6513249, 3) != 0 ? 6 :
  // "xab" / "ab"
  slice_substring_case(p, 6447480, 3, 25185, 2) != 1 ? 7 :
  // "abc" / "z"
  slice_substring_case(p, 6513249, 3, 122, 1) != (0 - 1) ? 8 :
  // "ab" / "abc"
  slice_substring_case(p, 25185, 2, 6513249, 3) != (0 - 1) ? 9 :
  // "" / "a"
  slice_substring_case(p, 0, 0, 97, 1) != (0 - 1) ? 10 :
  // "abc" / ""
  slice_substring_case(p, 6513249, 3, 0, 0) != 0 ? 11 :
  // "" / ""
  slice_substring_case(p, 0, 0, 0, 0) != 0 ? 12 :
  // "a\u0000e" / "\u0000e"
  slice_substring_case(p, 6619233, 3, 25856, 2) != 1 ? 13 :
  0;

/// UTF-8 byte sequence repeats. Match Cyrillic 'ЖЖ...Ж!' after 128 copies of 'Ж'.
effect(mmap) fn slice_substring_utf8(p:int) -> int =
  let h = p in
  let n = p + 512 in
  let st = p + 768 in
  let _h = bslice_fill(h, 0, 320, 208) in
  let _n = bslice_fill(n + (_h & 0), 0, 64, 208) in
  let _ah = iterate(slice_substring_utf8_odd, 160, h + (_n & 0)) in
  let _an = iterate(slice_substring_utf8_odd, 32, n + (_ah & 0)) in
  let _end = bslice_set_u8(h + (_an & 0), 320, 33) + bslice_set_u8(n, 64, 33) in
  bslice_find_sub(h + (_end & 0), 321, n, 65, st) != 256 ? 14 : 0;

/// Write the second byte of UTF-8 U+0416 (D0 96).
effect(mmap) fn slice_substring_utf8_odd(p:int, i:int) -> int =
  let _w = bslice_set_u8(p, i * 2 + 1, 150) in p + (_w & 0);

/// Exercise an equal last byte but a differing long prefix.
effect(mmap) fn slice_substring_repeated_equal_last(p:int) -> int =
  let n = p + 512 in
  let _a = bslice_fill(p, 0, 162, 97) in
  let _b = bslice_set_u8(p + (_a & 0), 160, 98) in
  let _c = bslice_fill(n + (_b & 0), 0, 34, 97) in
  let _d = bslice_set_u8(n + (_c & 0), 32, 98) in
  bslice_find_sub(p + (_d & 0), 162, n, 34, p + 768) != 128 ? 15 :
  // "abxcabc" / "abc": the first same-final-byte candidate is not a match.
  slice_substring_case(p, 27974193114538593, 7, 6513249, 3) != 4 ? 16 : 0;

/// Translate bits into a byte sequence over the alphabet {0, 255}.
effect(mmap) fn slice_substring_bits_step(p:int, i:int, mask:int) -> int =
  let _w = bslice_set_u8(p, i, ((mask >> i) & 1) * 255) in p + (_w & 0);

/// Exact scalar reference for 4-byte needle in an 8-byte haystack.
fn slice_substring_bits_ref(acc:int, i:int, hay:int, ndl:int) -> int =
  acc >= 0 ? acc : (((hay >> i) & 15) == ndl ? i : (0 - 1));

/// Verify the real native ByteSlice search against that reference for all 4096 pairs.
effect(mmap) fn slice_substring_bits_case(acc:int, i:int, p:int) -> int =
  acc != 0 ? acc :
  let h = i >> 4 in
  let n = i & 15 in
  let _h = iterate(slice_substring_bits_step, 8, p, h) in
  let _n = iterate(slice_substring_bits_step, 4, p + 512 + (_h & 0), n) in
  let expected = iterate(slice_substring_bits_ref, 5, 0 - 1, h, n) in
  bslice_find_sub(p + (_n & 0), 8, p + 512, 4, p + 768) != expected ? 17 : 0;

/// Additional bounded synthetic byte cases. Scratch is separate from all inputs.
/// Every byte outside the documented 48-byte scratch is compared to its original value.
fn ssc_bits_len(code:int)->int =
  code<2?0:code<4?1:code<8?2:code<16?3:code<32?4:code<64?5:6;
/// Remove the length sentinel to recover an encoded binary pattern.
fn ssc_bits_mask(code:int,len:int)->int = code-(1<<len);
/// Map one selected bit to its synthetic byte value.
fn ssc_bit_byte(mask:int,i:int)->int = ((mask>>i)&1)*255;
/// Preserve the first matching offset in the independent bit oracle.
fn ssc_ref_step(acc:int,i:int,h:int,n:int,nlen:int)->int =
  acc>=0?acc:(((h>>i)&((1<<nlen)-1))==n?i:(0-1));
/// Return the expected first offset for a bounded variable-length pattern.
fn ssc_small_expected(h:int,hlen:int,n:int,nlen:int)->int =
  nlen==0?0:hlen<nlen?(0-1):iterate(ssc_ref_step,hlen-nlen+1,0-1,h,n,nlen);

/// Independent variable-length input patterns, with separate caller-owned windows.
effect(mmap) fn ssc_small_guard(ok:int,j:int,base:int,i:int)->int =
  let hc=i/31+1 in let nc=i%31+1 in
  let hl=ssc_bits_len(hc) in let nl=ssc_bits_len(nc) in
  let ho=8+i%4 in let no=32+(i/4)%4 in
  let skip=j>=64 && j<112 && nl>0 && hl>=nl in
  let w=j>=ho && j<ho+hl?ssc_bit_byte(ssc_bits_mask(hc,hl),j-ho):
    j>=no && j<no+nl?ssc_bit_byte(ssc_bits_mask(nc,nl),j-no):167 in
  ok==1 && (skip || bslice_u8(base,j)==w)?1:0;
/// Build each disjoint test pair and check result plus unchanged guard bytes.
effect(mmap) fn ssc_small_case(acc:int,i:int,p:int)->int =
  acc!=0?acc:
  let base=p+1024 in let hc=i/31+1 in let nc=i%31+1 in
  let hl=ssc_bits_len(hc) in let nl=ssc_bits_len(nc) in
  let hm=ssc_bits_mask(hc,hl) in let nm=ssc_bits_mask(nc,nl) in
  let ho=8+i%4 in let no=32+(i/4)%4 in
  let _f=bslice_fill(base,0,128,167) in
  let _h=iterate(slice_substring_bits_step,hl,base+ho+(_f&0),hm) in
  let _n=iterate(slice_substring_bits_step,nl,base+no+(_h&0),nm) in
  let got=bslice_find_sub(base+ho+(_n&0),hl,base+no,nl,base+64) in
  let want=ssc_small_expected(hm,hl,nm,nl) in
  let guards=iterate(ssc_small_guard,128,1,base,i) in
  got!=want?18:guards!=1?19:0;

/// Read-only aliased haystack/needle windows; separate scratch.
effect(mmap) fn ssc_alias_guard(ok:int,j:int,base:int,i:int)->int =
  let hc=i/49+1 in let hl=ssc_bits_len(hc) in let nl=i%7 in
  let ho=8+i%4 in let skip=j>=64 && j<112 && nl>0 in
  let w=j>=ho && j<ho+hl?ssc_bit_byte(ssc_bits_mask(hc,hl),j-ho):167 in
  ok==1 && (skip || bslice_u8(base,j)==w)?1:0;
/// Check the first match for a valid read-only aliased input window.
effect(mmap) fn ssc_alias_case(acc:int,i:int,p:int)->int =
  acc!=0?acc:
  let hc=i/49+1 in let hl=ssc_bits_len(hc) in
  let start=(i/7)%7 in let nl=i%7 in
  start>hl || nl>hl-start?0:
  let base=p+1024 in let ho=8+i%4 in let hm=ssc_bits_mask(hc,hl) in
  let nm=(hm>>start)&((1<<nl)-1) in
  let _f=bslice_fill(base,0,128,167) in
  let _h=iterate(slice_substring_bits_step,hl,base+ho+(_f&0),hm) in
  let got=bslice_find_sub(base+ho+(_h&0),hl,base+ho+start,nl,base+64) in
  let want=ssc_small_expected(hm,hl,nm,nl) in
  let guards=iterate(ssc_alias_guard,128,1,base,i) in
  got!=want?20:guards!=1?21:0;

/// Select one of four repeated-prefix needle lengths.
fn ssc_long_nlen(i:int)->int =
  i/24==0?9:i/24==1?17:i/24==2?33:65;
/// Select a bounded suffix offset for the long-case family.
fn ssc_long_offset(i:int)->int =
  let q=(i/4)%6 in q==0?0:q==1?1:q==2?7:q==3?31:q==4?64:127;
/// Generate the expected synthetic haystack byte for each long-case mode.
fn ssc_long_hbyte(j:int,hl:int,nl:int,mode:int)->int =
  mode==1?97:
  mode==2?((j==nl-1 || j==hl-1)?98:97):
  mode==3?(j==hl-2?98:97):(j==hl-1?98:97);
/// Generate the expected synthetic needle byte for each long-case mode.
fn ssc_long_nbyte(j:int,nl:int,mode:int)->int =
  mode==3?(j==nl-2?98:97):(j==nl-1?98:97);
/// Fill a single byte of the caller-owned synthetic haystack.
effect(mmap) fn ssc_long_hstep(p:int,j:int,hl:int,nl:int,mode:int)->int =
  let _w=bslice_set_u8(p,j,ssc_long_hbyte(j,hl,nl,mode)) in p+(_w&0);
/// Fill a single byte of the caller-owned synthetic needle.
effect(mmap) fn ssc_long_nstep(p:int,j:int,nl:int,mode:int)->int =
  let _w=bslice_set_u8(p,j,ssc_long_nbyte(j,nl,mode)) in p+(_w&0);
/// Check all long-case input and guard bytes outside the scratch window.
effect(mmap) fn ssc_long_guard(ok:int,j:int,base:int,i:int)->int =
  let nl=ssc_long_nlen(i) in let hl=nl+ssc_long_offset(i) in let mode=i%4 in
  let skip=j>=448 && j<496 in
  let w=j>=16 && j<16+hl?ssc_long_hbyte(j-16,hl,nl,mode):
    j>=256 && j<256+nl?ssc_long_nbyte(j-256,nl,mode):167 in
  ok==1 && (skip || bslice_u8(base,j)==w)?1:0;
/// Return 1 for value mismatch, 2 for input/canary mismatch, 0 on success.
effect(mmap) fn ssc_long_eval(p:int,i:int)->int =
  let base=p+1536 in let nl=ssc_long_nlen(i) in let hl=nl+ssc_long_offset(i) in let mode=i%4 in
  let _f=bslice_fill(base,0,512,167) in
  let _h=iterate(ssc_long_hstep,hl,base+16+(_f&0),hl,nl,mode) in
  let _n=iterate(ssc_long_nstep,nl,base+256+(_h&0),nl,mode) in
  let got=bslice_find_sub(base+16+(_n&0),hl,base+256,nl,base+448) in
  let want=mode==1?0-1:mode==2?0:hl-nl in
  let guards=iterate(ssc_long_guard,512,1,base,i) in
  guards!=1?2:got!=want?1:0;
/// Propagate the first long-case value or canary failure.
effect(mmap) fn ssc_long_case(acc:int,i:int,p:int)->int =
  acc!=0?acc:let rc=ssc_long_eval(p,i) in rc==0?0:21+rc;

/// Report first failed substring case or zero.
effect(exit, mmap) fn main() -> int =
  let p = sys_mmap_rw(4096) in
  sys_exit(p <= 0 ? 99 :
    let a = slice_substring_repeated(p) in a != 0 ? a :
    let b = slice_substring_edges(p) in b != 0 ? b :
    let c = slice_substring_utf8(p) in c != 0 ? c :
    let d = slice_substring_repeated_equal_last(p) in d != 0 ? d :
    let e = iterate(slice_substring_bits_case, 4096, 0, p) in e != 0 ? e :
    let f = iterate(ssc_small_case,3937,0,p) in f != 0 ? f :
    let g = iterate(ssc_alias_case,6223,0,p) in g != 0 ? g :
    iterate(ssc_long_case,96,0,p));
