/// Keccak-f[1600] and sponge absorption, FIPS 202.
/// Each lane is two unsigned words, low word first. The physical layout
/// is portable to 32-bit targets without narrowing the mathematical int.
/// A[0..49], column parity[50..59], B[60..109],
/// RC[110..157], input block[158..199]. Work indices are public.
fn keccak_workspace()->ints
  ensures ints_len(result)==200
  =
  ints(
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    1,0,32898,0,32906,2147483648,2147516416,2147483648,32907,0,
    2147483649,0,2147516545,2147483648,32777,2147483648,138,0,136,0,
    2147516425,0,2147483658,0,2147516555,0,139,2147483648,32905,2147483648,
    32771,2147483648,32770,2147483648,128,2147483648,32778,0,2147483658,2147483648,
    2147516545,2147483648,32896,2147483648,2147483649,0,2147516424,2147483648,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0
  );
/// The permutation uses relative coordinates; the original zero-based
/// interface and relocated sponge share one arithmetic definition.
fn keccak_rot(lo:int,hi:int,n:int)->int=u32_rotl_pair(lo,hi,n);
/// Compute theta column parity word for Keccak state.
fn keccak_parity(s:ints,i:int,base:int)->ints
  = ints_set(s,base+50+i,u32_xor(u32_xor(arena_get(s,base+i),arena_get(s,base+10+i)),
      u32_xor(arena_get(s,base+20+i),u32_xor(arena_get(s,base+30+i),arena_get(s,base+40+i)))));
/// Return starting lane index for Keccak state row.
fn keccak_row_start(i:int)->int=i<5?0:i<10?5:i<15?10:i<20?15:20;
/// Apply rho rotation and pi permutation to one Keccak lane.
fn keccak_rhopi_lane(s:ints,i:int,lo:int,hi:int,sd:int,base:int)->ints
  =
    let shift=u32_and(sd,255) in
    let dest=u32_shr(sd,8) in
    let a=u32_xor(arena_get(s,base+2*i),lo) in
    let b=u32_xor(arena_get(s,base+2*i+1),hi) in
    ints_set(ints_set(s,base+dest,keccak_rot(a,b,shift)),base+dest+1,keccak_rot(b,a,shift));
/// Return Keccak rho rotation offset for lane coordinates (x, y).
fn keccak_rho(x:int,y:int)->int
  = x==0?(y==0?0:y==1?36:y==2?3:y==3?41:18):
    x==1?(y==0?1:y==1?44:y==2?10:y==3?45:2):
    x==2?(y==0?62:y==1?6:y==2?43:y==3?15:61):
    x==3?(y==0?28:y==1?55:y==2?25:y==3?21:56):
    (y==0?27:y==1?20:y==2?39:y==3?8:14);
/// Return Keccak pi destination lane index for coordinates (x, y).
fn keccak_pi_dest(x:int,y:int)->int
  = x==0?(y==0?60:y==1?92:y==2?74:y==3?106:88):
    x==1?(y==0?80:y==1?62:y==2?94:y==3?76:108):
    x==2?(y==0?100:y==1?82:y==2?64:y==3?96:78):
    x==3?(y==0?70:y==1?102:y==2?84:y==3?66:98):
    (y==0?90:y==1?72:y==2?104:y==3?86:68);
/// Apply rho-pi step to one column of Keccak state.
fn keccak_rhopi_column(s:ints,x:int,base:int)->ints
  =
    let prev=base+50+2*(x==0?4:x-1) in
    let next=base+50+2*(x==4?0:x+1) in
    let c=arena_get(s,next) in
    let d=arena_get(s,next+1) in
    let lo=u32_xor(arena_get(s,prev),u32_rotl_pair(c,d,1)) in
    let hi=u32_xor(arena_get(s,prev+1),u32_rotl_pair(d,c,1)) in
    keccak_rhopi_lane(keccak_rhopi_lane(keccak_rhopi_lane(keccak_rhopi_lane(keccak_rhopi_lane(s,x+0,lo,hi,u32_or(keccak_rho(x,0),u32_shl(keccak_pi_dest(x,0),8)),base),x+5,lo,hi,u32_or(keccak_rho(x,1),u32_shl(keccak_pi_dest(x,1),8)),base),x+10,lo,hi,u32_or(keccak_rho(x,2),u32_shl(keccak_pi_dest(x,2),8)),base),x+15,lo,hi,u32_or(keccak_rho(x,3),u32_shl(keccak_pi_dest(x,3),8)),base),x+20,lo,hi,u32_or(keccak_rho(x,4),u32_shl(keccak_pi_dest(x,4),8)),base);
/// Apply rho-pi permutation across all columns of Keccak state.
fn keccak_rhopi_all(s:ints,base:int)->ints
  = keccak_rhopi_column(keccak_rhopi_column(keccak_rhopi_column(keccak_rhopi_column(keccak_rhopi_column(s,0,base),1,base),2,base),3,base),4,base);
/// Compute non-linear Keccak chi transform word.
fn keccak_chi_word(a:int,b:int,c:int)->int=u32_xor(a,u32_and(u32_xor(b,4294967295),c));
/// Apply Keccak chi step across state row at index.
fn keccak_chi(s:ints,i:int,base:int)->ints
  =
    let row=keccak_row_start(i) in
    let x=i-row in
    let a=base+60+2*i in
    let b=base+60+2*(row+(x==4?0:x+1)) in
    let c=base+60+2*(row+(x>=3?x-3:x+2)) in
    ints_set(ints_set(s,base+2*i,keccak_chi_word(arena_get(s,a),arena_get(s,b),arena_get(s,c))),
      base+2*i+1,keccak_chi_word(arena_get(s,a+1),arena_get(s,b+1),arena_get(s,c+1)));
/// XOR round constant into lane 0 of Keccak state.
fn keccak_iota(s:ints,r:int,base:int)->ints
  = ints_set(ints_set(s,base,u32_xor(arena_get(s,base),arena_get(s,base+110+2*r))),
      base+1,u32_xor(arena_get(s,base+1),arena_get(s,base+111+2*r)));
/// Execute one full Keccak-f[1600] permutation round.
fn keccak_round(s:ints,r:int,base:int)->ints
  = keccak_iota(iterate(keccak_chi,25,keccak_rhopi_all(iterate(keccak_parity,10,s,base),base),base),r,base);
/// Run all Keccak-f[1600] rounds starting at state base offset.
fn keccak_permute_at(s:ints,base:int)->ints=iterate(keccak_round,24,s,base);
/// Run Keccak-f[1600] permutation on state buffer.
fn keccak_permute(s:ints)->ints=keccak_permute_at(s,0);
/// XOR one input word into Keccak state at base offset.
fn keccak_absorb_word(s:ints,i:int,src:int,base:int)->ints
  = ints_set(s,base+i,u32_xor(arena_get(s,base+i),arena_get(s,src+i)));
/// Absorb n input words into Keccak state at base offset.
fn keccak_absorb_at(s:ints,n:int,src:int,base:int)->ints
  = keccak_permute_at(iterate(keccak_absorb_word,n,s,src,base),base);
/// Absorb n input words into Keccak state.
fn keccak_absorb(s:ints,n:int)->ints=keccak_absorb_at(s,n,158,0);
/// Absorb one rate-sized block and permute Keccak state.
fn keccak_absorb_batch_step(s:ints,i:int,rate:int)->ints
  = keccak_absorb_at(s,rate,158+rate*i,0);
/// Absorb multiple rate-sized blocks into Keccak state.
fn keccak_absorb_batch(s:ints,blocks:int,rate:int)->ints
  = iterate(keccak_absorb_batch_step,blocks,s,rate);
