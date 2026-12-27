// AES-256 and GCM over packed big-endian 32-bit words (FIPS 197,
// SP 800-38D). Four byte lanes are evaluated in parallel. There are
// no secret-indexed S-box or GHASH tables; all arithmetic paths are
// independent of secret bits. This is a software reference kernel,
// not a claim of measured side-channel resistance.
// Region: key schedule 0..59; AES state 60..63; round scratch 64..67;
// H 68..71; GHASH accumulator 72..75; V 76..79; Z 80..83;
// GHASH X 84..87; counter 88..91; tag mask 92..95;
// tag 96..99; verification outcome 100; data starts at 104.
/// Computes aes-gcm header word count.
fn gcm_header_words()->int ensures result==104;
/// Computes aes-gcm record bytes.
fn gcm_record_bytes()->int ensures result==65536;
/// Computes aes-gcm AES xtime.
fn aes_xtime(x:int)->int
  = u32_xor(u32_and(u32_shl(x,1),4278124286),u32(u32_shr(u32_and(x,2155905152),7)*27));
// Composite-field S-box: AES GF(2^8) is isomorphic to GF(16)[T]
// with beta=0x5c (beta^4+beta+1=0), T=0x12
// (T^16+T=1), T^2+T=mu, mu=0xb in the beta basis.
// Four byte lanes use fixed field operations, not secret-addressed tables.
/// Computes aes-gcm AES basis input.
fn aes_basis_in(x:int)->int
  = u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_and(x,16843009),u32_mul(u32_and(u32_shr(x,1),16843009),43)),u32_mul(u32_and(u32_shr(x,2),16843009),67)),u32_mul(u32_and(u32_shr(x,3),16843009),73)),u32_mul(u32_and(u32_shr(x,4),16843009),59)),u32_mul(u32_and(u32_shr(x,5),16843009),214)),u32_mul(u32_and(u32_shr(x,6),16843009),51)),u32_mul(u32_and(u32_shr(x,7),16843009),225));
/// Computes aes-gcm AES basis affine.
fn aes_basis_affine(x:int)->int
  = u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_mul(u32_and(x,16843009),31),u32_mul(u32_and(u32_shr(x,1),16843009),178)),u32_mul(u32_and(u32_shr(x,2),16843009),171)),u32_mul(u32_and(u32_shr(x,3),16843009),54)),u32_mul(u32_and(u32_shr(x,4),16843009),207)),u32_mul(u32_and(u32_shr(x,5),16843009),165)),u32_mul(u32_and(u32_shr(x,6),16843009),209)),u32_mul(u32_and(u32_shr(x,7),16843009),228)),1667457891);
/// Computes aes-gcm aes16 xtime.
fn aes16_xtime(a:int)->int
  = u32_xor(u32_and(u32_shl(a,1),235802126),u32_mul(u32_shr(u32_and(a,134744072),3),3));
/// Computes aes-gcm aes16 mask.
fn aes16_mask(b:int)->int = u32_mul(u32_and(b,16843009),15);
/// Computes aes-gcm aes16 multiply.
fn aes16_mul(a:int,b:int)->int
  = let a1=aes16_xtime(a) in
    let a2=aes16_xtime(a1) in
    let a3=aes16_xtime(a2) in
    u32_xor(u32_xor(u32_xor(u32_and(a,aes16_mask(b)),u32_and(a1,aes16_mask(u32_shr(b,1)))),u32_and(a2,aes16_mask(u32_shr(b,2)))),u32_and(a3,aes16_mask(u32_shr(b,3))));
/// Computes aes-gcm aes16 square.
fn aes16_square(a:int)->int
  = u32_xor(u32_xor(u32_xor(u32_and(a,16843009),u32_mul(u32_and(u32_shr(a,1),16843009),4)),u32_mul(u32_and(u32_shr(a,2),16843009),3)),u32_mul(u32_and(u32_shr(a,3),16843009),12));
/// Computes aes-gcm aes16 norm square.
fn aes16_norm_square(a:int)->int
  = u32_xor(u32_xor(u32_xor(u32_mul(u32_and(a,16843009),11),u32_mul(u32_and(u32_shr(a,1),16843009),10)),u32_mul(u32_and(u32_shr(a,2),16843009),14)),u32_mul(u32_and(u32_shr(a,3),16843009),13));
/// Computes aes-gcm aes16 inverse.
fn aes16_inverse(a:int)->int
  =
    let b0=u32_and(a,16843009) in
    let b1=u32_and(u32_shr(a,1),16843009) in
    let b2=u32_and(u32_shr(a,2),16843009) in
    let b3=u32_and(u32_shr(a,3),16843009) in
    u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(b0,u32_mul(b1,9)),u32_mul(u32_and(b0,b1),6)),u32_mul(b2,13)),u32_mul(u32_and(b0,b2),7)),u32_mul(u32_and(b1,b2),3)),u32_and(u32_and(b0,b1),b2)),u32_mul(b3,15)),u32_mul(u32_and(b0,b3),12)),u32_mul(u32_and(b1,b3),10)),u32_mul(u32_and(u32_and(b0,b1),b3),2)),u32_mul(u32_and(b2,b3),8)),u32_mul(u32_and(u32_and(b0,b2),b3),4)),u32_mul(u32_and(u32_and(b1,b2),b3),9));
/// Computes aes-gcm AES subword.
fn aes_subword(x:int)->int
  = let basis=aes_basis_in(x) in
    let a=u32_and(basis,252645135) in
    let b=u32_and(u32_shr(basis,4),252645135) in
    let norm=u32_xor(u32_xor(aes16_square(a),aes16_mul(a,b)),aes16_norm_square(b)) in
    let ni=aes16_inverse(norm) in
    aes_basis_affine(u32_or(aes16_mul(u32_xor(a,b),ni),u32_shl(aes16_mul(b,ni),4)));
/// Computes aes-gcm AES round constant.
fn aes_rcon(i:int)->int
  = i==0?16777216:i==1?33554432:i==2?67108864:i==3?134217728:i==4?268435456:i==5?536870912:1073741824;
// Expand eight groups of eight words. The last group needs only four.
/// Computes updated state for aes-gcm AES expand step.
fn aes_expand_step(s:ints,i:int)->ints
  = let at=8+8*i in
    let a=u32_xor(u32_xor(arena_get(s,at-8),aes_subword(u32_rotl(arena_get(s,at-1),8))),aes_rcon(i)) in
    let b=u32_xor(a,arena_get(s,at-7)) in
    let c=u32_xor(b,arena_get(s,at-6)) in
    let d=u32_xor(c,arena_get(s,at-5)) in
    let e=u32_xor(aes_subword(d),arena_get(s,at-4)) in
    let f=u32_xor(e,arena_get(s,at-3)) in
    let g=u32_xor(f,arena_get(s,at-2)) in
    let h=u32_xor(g,arena_get(s,at-1)) in
    let t=ints_set(ints_set(ints_set(ints_set(s,at,a),at+1,b),at+2,c),at+3,d) in
    i==6?t:ints_set(ints_set(ints_set(ints_set(t,at+4,e),at+5,f),at+6,g),at+7,h);
/// Computes updated state for aes-gcm aes256 expand.
fn aes256_expand(s:ints)->ints = iterate(aes_expand_step,7,s);
/// Computes aes-gcm AES mix.
fn aes_mix(x:int)->int
  = let r=u32_rotl(x,8) in
    let total=u32_xor(u32_xor(u32_xor(x,r),u32_rotl(x,16)),u32_rotl(x,24)) in
    u32_xor(u32_xor(x,total),aes_xtime(u32_xor(x,r)));
/// Computes aes-gcm AES shift column.
fn aes_shift_column(s:ints,i:int)->int
  = u32_xor(u32_xor(u32_xor(u32_and(arena_get(s,64+i),4278190080),u32_and(arena_get(s,64+u32_and(i+1,3)),16711680)),u32_and(arena_get(s,64+u32_and(i+2,3)),65280)),u32_and(arena_get(s,64+u32_and(i+3,3)),255));
/// Updates state for aes-gcm AES subtract step.
fn aes_sub_step(s:ints,i:int)->ints = ints_set(s,64+i,aes_subword(arena_get(s,60+i)));
/// Updates state for aes-gcm AES round step.
fn aes_round_step(s:ints,i:int,round:int,last:bool)->ints
  = let x=aes_shift_column(s,i) in
    ints_set(s,60+i,u32_xor(last?x:aes_mix(x),arena_get(s,4*round+i)));
/// Updates state for aes-gcm AES round.
fn aes_round(s:ints,i:int)->ints
  = iterate(aes_round_step,4,iterate(aes_sub_step,4,s),i+1,i==13);
/// Updates state for aes-gcm AES initial.
fn aes_initial(s:ints,i:int)->ints = ints_set(s,60+i,u32_xor(arena_get(s,60+i),arena_get(s,i)));
/// Computes updated state for aes-gcm aes256 block.
fn aes256_block(s:ints)->ints = iterate(aes_round,14,iterate(aes_initial,4,s));

// GCM polynomial multiplication in the standard reflected bit ordering.
// X and H are 128-bit values, four big-endian words. Fixed 128 steps;
// selection uses a full-word mask, never a branch on a secret bit.
/// Computes updated state for aes-gcm multiply step.
fn gcm_mul_step(s:ints,i:int)->ints
  = let word=u32_shr(i,5) in let bit=31-u32_and(i,31) in
    let mask=u32(0-u32_and(u32_shr(arena_get(s,84+word),bit),1)) in
    let a=arena_get(s,76) in let b=arena_get(s,77) in
    let c=arena_get(s,78) in let d=arena_get(s,79) in
    let z0=u32_xor(arena_get(s,80),u32_and(a,mask)) in
    let z1=u32_xor(arena_get(s,81),u32_and(b,mask)) in
    let z2=u32_xor(arena_get(s,82),u32_and(c,mask)) in
    let z3=u32_xor(arena_get(s,83),u32_and(d,mask)) in
    let reduce=u32_and(u32(0-u32_and(d,1)),3774873600) in
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
      76,u32_xor(u32_shr(a,1),reduce)),77,u32_or(u32_shr(b,1),u32_shl(a,31))),
      78,u32_or(u32_shr(c,1),u32_shl(b,31))),79,u32_or(u32_shr(d,1),u32_shl(c,31))),
      80,z0),81,z1),82,z2),83,z3);
/// Updates state for aes-gcm begin multiply.
fn gcm_begin_mul(s:ints,i:int)->ints
  = ints_set(ints_set(ints_set(s,76+i,arena_get(s,68+i)),80+i,0),84+i,u32_xor(arena_get(s,84+i),arena_get(s,72+i)));
/// Computes updated state for aes-gcm hash block.
fn gcm_hash_block(s:ints)->ints
  = iterate(arena_copy_at,4,iterate(gcm_mul_step,128,iterate(gcm_begin_mul,4,s)),80,72);
/// Computes updated state for aes-gcm block.
fn gcm_block(s:ints,i:int,base:int)->ints
  = gcm_hash_block(iterate(arena_copy_at,4,s,base+4*i,84));
/// Computes updated state for aes-gcm initialize.
fn gcm_init(s:ints)->ints
  = let a=aes256_expand(s) in
    let h=aes256_block(iterate(arena_zero_at,4,a,60)) in
    let y=iterate(arena_zero_at,4,iterate(arena_copy_at,4,h,60,68),72) in
    let j=ints_set(y,91,1) in
    iterate(arena_copy_at,4,aes256_block(iterate(arena_copy_at,4,j,88,60)),60,92);
/// Computes aes-gcm byte mask.
fn gcm_byte_mask(n:int)->int
  = n>=4?4294967295:n<=0?0:u32_shl(4294967295,8*(4-n));
/// Updates state for aes-gcm pad word.
fn gcm_pad_word(s:ints,i:int,base:int,remain:int)->ints
  = ints_set(s,base+i,u32_and(arena_get(s,base+i),gcm_byte_mask(remain-4*i)));
/// Computes updated state for aes-gcm pad region.
fn gcm_pad_region(s:ints,blocks:int,base:int,size:int)->ints
  = blocks==0?s:iterate(gcm_pad_word,4,s,base+4*(blocks-1),size-16*(blocks-1));
/// Computes updated state for aes-gcm pad input.
fn gcm_pad_input(s:ints,ab:int,db:int,an:int,dn:int)->ints
  = gcm_pad_region(gcm_pad_region(s,ab,gcm_header_words(),an),db,gcm_header_words()+4*ab,dn);
/// Updates state for aes-gcm counter word.
fn gcm_ctr_word(s:ints,i:int,base:int,remain:int)->ints
  = ints_set(s,base+i,u32_and(u32_xor(arena_get(s,base+i),arena_get(s,60+i)),gcm_byte_mask(remain-4*i)));
/// Updates state for aes-gcm counter.
fn gcm_ctr(s:ints,i:int,base:int,size:int)->ints
  = let next=ints_set(s,91,u32(arena_get(s,91)+1)) in
    iterate(gcm_ctr_word,4,aes256_block(iterate(arena_copy_at,4,next,88,60)),base+4*i,size-16*i);
/// Computes updated state for aes-gcm encrypt block.
fn gcm_encrypt_block(s:ints,i:int,base:int,size:int)->ints
  = gcm_block(gcm_ctr(s,i,base,size),i,base);
/// Updates state for aes-gcm length block.
fn gcm_length_block(s:ints,aad_bytes:int,data_bytes:int)->ints
  = gcm_hash_block(ints_set(ints_set(ints_set(ints_set(s,84,u32_shr(aad_bytes,29)),85,u32_shl(aad_bytes,3)),86,u32_shr(data_bytes,29)),87,u32_shl(data_bytes,3)));
/// Updates state for aes-gcm tag word.
fn gcm_tag_word(s:ints,i:int)->ints
  = ints_set(s,96+i,u32_xor(arena_get(s,72+i),arena_get(s,92+i)));
/// Computes aes-gcm tag difference.
fn gcm_tag_difference(s:ints)->int
  = u32_xor(0,u32_or(u32_or(u32_xor(arena_get(s,96),u32_xor(arena_get(s,72),arena_get(s,92))),u32_xor(arena_get(s,97),u32_xor(arena_get(s,73),arena_get(s,93)))),u32_or(u32_xor(arena_get(s,98),u32_xor(arena_get(s,74),arena_get(s,94))),u32_xor(arena_get(s,99),u32_xor(arena_get(s,75),arena_get(s,95))))));
// The physical entry sizes are public. Full blocks are padded to four
// words, with zero tail bytes on input. The host does no cipher math.
/// Returns whether aes-gcm extent.
fn gcm_extent(s:ints,ab:int,db:int,an:int,dn:int)->bool
  = ab>=0 && db>=0 && an>=0 && dn>=0 &&
    an<=16*ab && an>16*(ab-1) && dn<=16*db && dn>16*(db-1) &&
    gcm_header_words()+4*(ab+db)<=ints_len(s);
/// Updates state for aes-gcm seal core.
fn gcm_seal_core(s:ints,ab:int,db:int,an:int,dn:int)->ints
  = !gcm_extent(s,ab,db,an,dn)?ints_set(s,100,0):
    let h=iterate(gcm_block,ab,gcm_init(gcm_pad_input(s,ab,db,an,dn)),gcm_header_words()) in
    let c=iterate(gcm_encrypt_block,db,h,gcm_header_words()+4*ab,dn) in
    ints_set(iterate(gcm_tag_word,4,gcm_length_block(c,an,dn)),100,1);
/// Updates state for aes-gcm verified open.
fn gcm_verified_open(s:ints,db:int,base:int,dn:int)->ints
  = gcm_tag_difference(s)!=0?ints_set(s,100,0):
    ints_set(iterate(gcm_ctr,db,s,base,dn),100,1);
/// Updates state for aes-gcm open core.
fn gcm_open_core(s:ints,ab:int,db:int,an:int,dn:int)->ints
  = !gcm_extent(s,ab,db,an,dn)?ints_set(s,100,0):
    let h=iterate(gcm_block,ab,gcm_init(gcm_pad_input(s,ab,db,an,dn)),gcm_header_words()) in
    let base=gcm_header_words()+4*ab in
    gcm_verified_open(gcm_length_block(iterate(gcm_block,db,h,base),an,dn),db,base,dn);

// The public machine region contains only the result, public tag,
// public AAD and status. Clear the key schedule and all round scratch
// even on rejection, before the region crosses the output boundary.
// This does not assert that compiler registers/OS memory are erased.
/// Computes updated state for aes-gcm aes256 GCM seal.
fn aes256_gcm_seal(s:ints,ab:int,db:int,an:int,dn:int)->ints
  = iterate(arena_zero_at,96,gcm_seal_core(s,ab,db,an,dn),0);
/// Computes updated state for aes-gcm aes256 GCM open.
fn aes256_gcm_open(s:ints,ab:int,db:int,an:int,dn:int)->ints
  = iterate(arena_zero_at,96,gcm_open_core(s,ab,db,an,dn),0);

// Packed full-block CTR projection for an already expanded AES-256 key.
// Counter word 91 advances exactly as in GCM; the caller owns nonce
// allocation and authentication. No independent unauthenticated cipher
// protocol is introduced. Both temporary AES regions are cleared.
/// Computes updated state for aes-gcm aes256 counter expanded.
fn aes256_ctr_expanded(s:ints)->ints
  = ints_len(s)<104?s:iterate(arena_zero_at,8,iterate(gcm_ctr,u32_shr(ints_len(s)-104,2),s,104,4*(ints_len(s)-104)),60);

// One resident entry exposes both authenticated operations through the
// ordinary Boolean domain. The same canonical seal/open semantics apply.
/// Computes updated state for aes-gcm aes256 GCM record.
fn aes256_gcm_record(s:ints,ab:int,db:int,an:int,dn:int,decrypt:bool)->ints
  = decrypt?aes256_gcm_open(s,ab,db,an,dn):aes256_gcm_seal(s,ab,db,an,dn);
