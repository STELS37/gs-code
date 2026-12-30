// Physical row pages use 128 slots; occupancy and Boolean columns
// share the exact same 32-bit bit-plane geometry. All functions are
// independent of a row's logical types and primary key representation.
/// Implements row page slots (no args) -> int.
fn row_page_slots()->int ensures result==128;
/// Implements row page word bits (no args) -> int.
fn row_page_word_bits()->int ensures result==32;
/// Implements row slot rank (1 arg) -> int.
fn row_slot_rank(bit:int)->int
  = (u32_and(bit,2863311530)!=0?1:0)
    +(u32_and(bit,3435973836)!=0?2:0)
    +(u32_and(bit,4042322160)!=0?4:0)
    +(u32_and(bit,4278255360)!=0?8:0)
    +(u32_and(bit,4294901760)!=0?16:0);
/// Implements row slot claim (1 arg) -> int.
fn row_slot_claim(word:int)->int
  = let mask=u32(word) in
    let free=u32_xor(mask,4294967295) in
    let bit=u32_and(free,u32_sub(0,free)) in
    bit==0?mask*64+32:u32_or(mask,bit)*64+row_slot_rank(bit);
/// Writes/updates row slot write (3 args) -> int.
fn row_slot_write(word:int,slot:int,present:bool)->int
  = let bit=u32_shl(1,slot) in
    present?u32_or(word,bit):u32_and(word,u32_xor(bit,4294967295));


// The complete allocation primitive receives four occupancy words
// followed by one receipt word. It updates only that owned region.
/// Implements row page free word (1 arg) -> int.
/// Normalize each raw 32-bit bitmap word before the all-ones comparison:
/// native integer region loads can sign-extend 0xffffffff to -1.
fn row_page_free_word(s:ints)->int
  = u32(ints_get(s,0,4294967295))!=4294967295?0:
    u32(ints_get(s,1,4294967295))!=4294967295?1:
    u32(ints_get(s,2,4294967295))!=4294967295?2:
    u32(ints_get(s,3,4294967295))!=4294967295?3:4;
/// Implements row page claim word (3 args) -> ints.
fn row_page_claim_word(s:ints,w:int,receipt:int)->ints
  = w>=4?ints_set(ints_set(s,4,128),receipt,128):
    let mask=u32(ints_get(s,w,0)) in
    let free=u32_xor(mask,4294967295) in
    let bit=u32_and(free,u32_sub(0,free)) in
    let slot=w*32+row_slot_rank(bit) in
    ints_set(ints_set(ints_set(s,w,u32_or(mask,bit)),4,slot),receipt,slot);
/// Implements row page reserve word (2 args) -> ints.
fn row_page_reserve_word(s:ints,w:int)->ints
  = row_page_claim_word(s,w,4);
/// Implements row page reserve (1 arg) -> ints.
fn row_page_reserve(s:ints)->ints
  = ints_len(s)<5?s:row_page_reserve_word(s,row_page_free_word(s));
/// Implements row page release (2 args) -> ints.
fn row_page_release(s:ints,slot:int)->ints
  = ints_len(s)<5 || slot<0 || slot>=128?s:
    let w=u32_shr(slot,5) in
    ints_set(s,w,row_slot_write(ints_get(s,w,0),u32_and(slot,31),false));

// Fresh pages receive a contiguous initial allocation. Construct the
// entire occupancy bitmap at once from the admitted live count.
/// Implements row page prefix word (2 args) -> int.
fn row_page_prefix_word(n:int,w:int)->int
  = let k=n-32*w in
    k<=0?0:k>=32?4294967295:u32_sub(u32_shl(1,k),1);
/// Executes row page prefix step (3 args) -> ints.
fn row_page_prefix_step(s:ints,w:int,n:int)->ints
  = ints_set(s,w,row_page_prefix_word(n,w));
/// Implements row page prefix (2 args) -> ints.
fn row_page_prefix(s:ints,n:int)->ints
  = ints_len(s)<5 || n<0 || n>128?s:iterate(row_page_prefix_step,4,s,n);


// A transaction reserves several physical slots in canonical ascending
// free-slot order. Its receipt occupies [5,5+n); full is the sentinel.
/// Executes row page claim step (2 args) -> ints.
fn row_page_claim_step(s:ints,i:int)->ints
  = row_page_claim_word(s,row_page_free_word(s),5+i);
/// Implements row page claim batch (2 args) -> ints.
fn row_page_claim_batch(s:ints,n:int)->ints
  = ints_len(s)<133 || n<0 || n>128?s:iterate(row_page_claim_step,n,s);

// A net Boolean patch contains the original four words, four set
// masks, and four clear masks. Clear wins on overlap; the transaction
// adapter supplies disjoint masks for last-write semantics.
/// Implements row page bit patch (3 args) -> int.
fn row_page_bit_patch(word:int,set:int,clear:int)->int
  = u32_and(u32_or(word,set),u32_xor(clear,4294967295));
/// Executes row page bits step (2 args) -> ints.
fn row_page_bits_step(s:ints,i:int)->ints
  = ints_set(s,i,row_page_bit_patch(ints_get(s,i,0),ints_get(s,4+i,0),ints_get(s,8+i,0)));
/// Executes row page bits apply (1 arg) -> ints.
fn row_page_bits_apply(s:ints)->ints
  = ints_len(s)<12?s:iterate(row_page_bits_step,4,s);

 
// Page ownership transition. A frame contains the committed four-word
// occupancy, one scratch word, four release words, status, final live
// count, and an ordered claim receipt. The machine establishes the
// complete candidate extent before it writes any occupancy or receipt.
// A refused request changes only status, leaving the prior ownership
// and any existing receipt intact.
/// Implements row page popcount (1 arg) -> int.
fn row_page_popcount(word:int)->int
  = let a=u32_sub(word,u32_and(u32_shr(word,1),1431655765)) in
    let b=u32_add(u32_and(a,858993459),u32_and(u32_shr(a,2),858993459)) in
    let c=u32_and(u32_add(b,u32_shr(b,4)),252645135) in
    let d=u32_add(c,u32_shr(c,8)) in
    u32_and(u32_add(d,u32_shr(d,16)),63);
/// Implements row page release subset (2 args) -> bool.
fn row_page_release_subset(word:int,release:int)->bool
  = u32_and(word,release)==release;
/// Implements row page mask remove (2 args) -> int.
fn row_page_mask_remove(word:int,release:int)->int
  = u32_and(word,u32_xor(release,4294967295));
/// Implements row page tx releases (2 args) -> bool.
fn row_page_tx_releases(s:ints,w:int)->bool
  = row_page_release_subset(ints_get(s,w,0),ints_get(s,5+w,0));
/// Implements row page tx after (2 args) -> int.
fn row_page_tx_after(s:ints,w:int)->int
  = row_page_mask_remove(ints_get(s,w,0),ints_get(s,5+w,0));
/// Implements row page tx live (1 arg) -> int.
fn row_page_tx_live(s:ints)->int
  = row_page_popcount(row_page_tx_after(s,0))+row_page_popcount(row_page_tx_after(s,1))
    +row_page_popcount(row_page_tx_after(s,2))+row_page_popcount(row_page_tx_after(s,3));
/// Implements row page tx clear (2 args) -> ints.
fn row_page_tx_clear(s:ints,i:int)->ints
  = ints_set(s,i,row_page_tx_after(s,i));
/// Implements row page tx claim (2 args) -> ints.
fn row_page_tx_claim(s:ints,i:int)->ints
  = row_page_claim_word(s,row_page_free_word(s),11+i);
/// Implements row page tx accept (3 args) -> ints.
fn row_page_tx_accept(s:ints,n:int,live:int)->ints
  = live+n>128?ints_set(s,9,3):
    iterate(row_page_tx_claim,n,ints_set(ints_set(iterate(row_page_tx_clear,4,s),9,1),10,live+n));
/// Implements row page transition (2 args) -> ints.
fn row_page_transition(s:ints,n:int)->ints
  = n<0 || n>128 || ints_len(s)<11+n?s:
    !(row_page_tx_releases(s,0) && row_page_tx_releases(s,1)
      && row_page_tx_releases(s,2) && row_page_tx_releases(s,3))?ints_set(s,9,2):
    row_page_tx_accept(s,n,row_page_tx_live(s));

// Borrow the patch independently of the owned four-word destination.
// Both physical routes use exactly the same bitplane algebra.
/// Executes row page bits project step (3 args) -> ints.
fn row_page_bits_project_step(s:ints,i:int,patch:ints)->ints
  = ints_set(s,i,row_page_bit_patch(ints_get(s,i,0),ints_get(patch,i,0),ints_get(patch,4+i,0)));
/// Implements row page bits project (2 args) -> ints.
fn row_page_bits_project(s:ints,patch:ints)->ints
  = ints_len(s)<4 || ints_len(patch)<8?s:iterate(row_page_bits_project_step,4,s,patch);
/// Implements row page prefix owned (2 args) -> ints.
fn row_page_prefix_owned(s:ints,n:int)->ints
  = ints_len(s)<4 || n<0 || n>128?s:iterate(row_page_prefix_step,4,s,n);

// A counted page retains only its four occupancy words and one receipt.
// The same prefix algebra initializes empty and partially full pages.
/// Implements row page prefix counted (2 args) -> ints.
fn row_page_prefix_counted(s:ints,n:int)->ints
  = ints_len(s)<5 || n<0 || n>128?s:
    ints_set(iterate(row_page_prefix_step,4,s,n),4,n);

// The borrowed release mask is independent of the resident destination.
// Word four returns the exact live count (0..128) or refusal
// (129=invalid release, 130=capacity). The ordered claim receipt is
// the new occupancy minus the occupancy surviving the release.
/// Implements row page resident after (3 args) -> int.
fn row_page_resident_after(s:ints,release:ints,w:int)->int
  = row_page_mask_remove(ints_get(s,w,0),ints_get(release,w,0));
/// Implements row page resident valid (3 args) -> bool.
fn row_page_resident_valid(s:ints,release:ints,w:int)->bool
  = row_page_release_subset(ints_get(s,w,0),ints_get(release,w,0));
/// Implements row page resident live (2 args) -> int.
fn row_page_resident_live(s:ints,release:ints)->int
  = row_page_popcount(row_page_resident_after(s,release,0))
    +row_page_popcount(row_page_resident_after(s,release,1))
    +row_page_popcount(row_page_resident_after(s,release,2))
    +row_page_popcount(row_page_resident_after(s,release,3));
/// Implements row page resident clear (3 args) -> ints.
fn row_page_resident_clear(s:ints,i:int,release:ints)->ints
  = ints_set(s,i,row_page_resident_after(s,release,i));
// A whole free word is claimed algebraically, without repeating
// slot selection or materializing the individual receipts. At most
// one word is partially claimed; only that word needs a bit loop.
/// Implements row page word take (2 args) -> int.
fn row_page_word_take(word:int,i:int)->int
  = let free=u32_xor(word,4294967295) in
    u32_or(word,u32_and(free,u32_sub(0,free)));
/// Implements row page resident word (3 args) -> ints.
fn row_page_resident_word(s:ints,i:int,release:ints)->ints
  = let word=row_page_resident_after(s,release,i) in
    let n=ints_get(s,4,0) in
    let free=32-row_page_popcount(word) in
    let take=n<free?n:free in
    let next=take==0?word:take==free?4294967295:iterate(row_page_word_take,take,word) in
    ints_set(ints_set(s,i,next),4,n-take);
/// Implements row page resident accept (4 args) -> ints.
fn row_page_resident_accept(s:ints,release:ints,n:int,live:int)->ints
  = live+n>128?ints_set(s,4,130):
    ints_set(n==0?iterate(row_page_resident_clear,4,s,release):
      iterate(row_page_resident_word,4,ints_set(s,4,n),release),4,live+n);
/// Implements row page transition resident (3 args) -> ints.
fn row_page_transition_resident(s:ints,release:ints,n:int)->ints
  = ints_len(s)<5 || ints_len(release)<4 || n<0 || n>128?s:
    !(row_page_resident_valid(s,release,0) && row_page_resident_valid(s,release,1)
      && row_page_resident_valid(s,release,2) && row_page_resident_valid(s,release,3))?ints_set(s,4,129):
    row_page_resident_accept(s,release,n,row_page_resident_live(s,release));

// Allocation spans share the exact row-slot geometry. Bits outside
// the admitted extent are permanently occupied. The compact header
// owns its occupancy, last claim, population, extent and status.
/// Initializes row span init word (3 args) -> ints.
fn row_span_init_word(s:ints,i:int,n:int)->ints
  = ints_set(s,i,u32_xor(row_page_prefix_word(n,i),4294967295));
/// Initializes row span init (2 args) -> ints.
fn row_span_init(s:ints,n:int)->ints
  = ints_len(s)<8 || n<1 || n>128?s:
    ints_set(ints_set(ints_set(ints_set(iterate(row_span_init_word,4,s,n),4,128),5,0),6,n),7,1);
/// Implements row span take word (3 args) -> ints.
fn row_span_take_word(s:ints,w:int,live:int)->ints
  = w>=4?ints_set(s,7,2):
    ints_set(ints_set(row_page_claim_word(s,w,4),5,live+1),7,1);
/// Implements row span take (1 arg) -> ints.
fn row_span_take(s:ints)->ints
  = ints_len(s)<8?s:
    let live=ints_get(s,5,0) in
    live>=ints_get(s,6,0)?ints_set(s,7,2):row_span_take_word(s,row_page_free_word(s),live);
/// Implements row span release slot (4 args) -> ints.
fn row_span_release_slot(s:ints,slot:int,w:int,live:int)->ints
  = u32_and(ints_get(s,w,0),u32_shl(1,u32_and(slot,31)))==0?ints_set(s,7,3):
    ints_set(ints_set(ints_set(s,w,row_slot_write(ints_get(s,w,0),u32_and(slot,31),false)),5,live-1),7,1);
/// Implements row span release (2 args) -> ints.
fn row_span_release(s:ints,slot:int)->ints
  = ints_len(s)<8?s:
    let live=ints_get(s,5,0) in
    slot<0 || slot>=ints_get(s,6,0) || slot>=128 || live==0?ints_set(s,7,3):
    row_span_release_slot(s,slot,u32_shr(slot,5),live);

// Select the smallest admitted maximum contiguous extent. Ties keep
// catalog order; count is the absent-coordinate receipt. The host
// supplies the exact capacity summary, not allocation attempts.
/// Executes storage segment choice step (5 args) -> int.
fn storage_segment_choice_step(best:int,i:int,limits:ints,count:int,need:int)->int
  = let available=ints_get(limits,i,0) in
    available<need?best:
    best==count || available<ints_get(limits,best,0)?i:best;
/// Implements storage segment choose (3 args) -> int.
fn storage_segment_choose(limits:ints,count:int,need:int)->int
  = count<0 || count>ints_len(limits) || need<=0?count:
    iterate(storage_segment_choice_step,count,count,limits,count,need);

// The resident root catalog is one authority per memory domain.
// Header: registered count, receipt, reserved, reserved.
// Record: generation low/high, active root bank, reserved.
// Patch: table coordinate, expected low/high/bank, next bank.
// The strictly ascending patch admits all roots before any change.
/// Implements row root base (1 arg) -> int.
fn row_root_base(table:int)->int = 4+4*table;
/// Implements row root register (1 arg) -> ints.
fn row_root_register(s:ints)->ints
  = let count=ints_get(s,0,0) in
    let at=row_root_base(count) in
    ints_len(s)<4?s:at+4>ints_len(s)?ints_set(s,1,2):
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,at,0),at+1,0),at+2,1),at+3,0),0,count+1),1,1);
/// Implements row root valid (3 args) -> bool.
fn row_root_valid(s:ints,p:ints,i:int)->bool
  = let at=5*i in
    let table=ints_get(p,at,4294967295) in
    let root=row_root_base(table) in
    let low=ints_get(p,at+1,0) in
    let high=ints_get(p,at+2,0) in
    let bank=ints_get(p,at+3,0) in
    let next=ints_get(p,at+4,0) in
    table<ints_get(s,0,0) &&
    (i==0 || ints_get(p,at-5,4294967295)<table) &&
    (bank==1 || bank==2) && (next==1 || next==2) &&
    ints_get(s,root,0)==low && ints_get(s,root+1,0)==high &&
    ints_get(s,root+2,0)==bank &&
    (low!=4294967295 || high!=4294967295);
/// Verifies row root check step (4 args) -> int.
fn row_root_check_step(ok:int,i:int,s:ints,p:ints)->int
  = ok==0?0:row_root_valid(s,p,i)?1:0;
/// Implements row root ready (3 args) -> int.
fn row_root_ready(s:ints,p:ints,batchCount:int)->int
  = ints_len(s)<4 || batchCount<0 || 5*batchCount>ints_len(p)
    || row_root_base(ints_get(s,0,0))>ints_len(s)?0:
    iterate(row_root_check_step,batchCount,1,s,p);
/// Implements row root install (3 args) -> ints.
fn row_root_install(s:ints,i:int,p:ints)->ints
  = let at=5*i in
    let root=row_root_base(ints_get(p,at,0)) in
    let low=ints_get(p,at+1,0) in
    let high=ints_get(p,at+2,0) in
    ints_set(ints_set(ints_set(s,root,u32_add(low,1)),root+1,
      u32_add(high,low==4294967295?1:0)),root+2,ints_get(p,at+4,0));
/// Implements row root publish (3 args) -> ints.
fn row_root_publish(s:ints,p:ints,batchCount:int)->ints
  = ints_len(s)<4?s:row_root_ready(s,p,batchCount)==0?ints_set(s,1,2):
    ints_set(iterate(row_root_install,batchCount,s,p),1,1);

// Sparse groups of 32 physical row pages. The first two words are
// membership and partial-page bitplanes; subsequent pairs are stable
// segment identity and offset of the resident page header.
// A zero segment denotes absence. A short group needs only the
// pairs actually admitted by its highest occupied coordinate.
/// Writes/updates row catalog store (5 args) -> ints.
fn row_catalog_store(s:ints,slot:int,segment:int,offset:int,partial:bool)->ints
  = let at=2+2*slot in
    slot<0 || slot>=32 || at+2>ints_len(s)?s:
    ints_set(ints_set(ints_set(ints_set(s,at,segment),at+1,segment==0?0:offset),
      0,row_slot_write(ints_get(s,0,0),slot,segment!=0)),
      1,row_slot_write(ints_get(s,1,0),slot,segment!=0 && partial));
/// Executes row catalog patch step (3 args) -> ints.
fn row_catalog_patch_step(s:ints,i:int,patch:ints)->ints
  = let at=4*i in
    row_catalog_store(s,ints_get(patch,at,32),ints_get(patch,at+1,0),
      ints_get(patch,at+2,0),ints_get(patch,at+3,0)!=0);
/// Implements row catalog patch (3 args) -> ints.
fn row_catalog_patch(s:ints,patch:ints,pageCount:int)->ints
  = ints_len(s)<4 || pageCount<0 || pageCount>32 || 4*pageCount>ints_len(patch)?s:
    iterate(row_catalog_patch_step,pageCount,s,patch);

// Self-describing radix nodes use four header words: tag, population
// low/high, and extent length. Tags 1/2 are narrow/wide leaves;
// tags 5..8 carry one to four radix bits. A branch's child coordinate
// record follows the header. A leaf owns its addresses then hashes.
/// Implements row radix header (4 args) -> ints.
fn row_radix_header(s:ints,tag:int,low:int,high:int)->ints
  = ints_len(s)<4 || (tag!=1 && tag!=2 && (tag<5 || tag>8))?s:
    ints_set(ints_set(ints_set(ints_set(s,0,tag),1,low),2,high),3,ints_len(s));
/// Implements row radix child (3 args) -> int.
fn row_radix_child(s:ints,fingerprint:int,depth:int)->int
  = let bits=ints_get(s,0,0)-4 in
    bits<1 || bits>4 || depth<0 || depth+bits>32?0:
    let d=u32_and(u32_shr(fingerprint,32-depth-bits),u32_sub(u32_shl(1,bits),1)) in
    let at=6+2*d in
    at+2>ints_len(s) || ints_get(s,at,0)==0?0:at;
// Integer bit length from exact unsigned geometry, without a loop
// proportional to the population. The lower bound uses binary lifting.
/// Implements row radix bit length a (1 arg) -> int.
fn row_radix_bit_length_a(n:int)->int
  = n>=2?2:1;
/// Implements row radix bit length b (1 arg) -> int.
fn row_radix_bit_length_b(n:int)->int
  = n>=4?2+row_radix_bit_length_a(u32_shr(n,2)):row_radix_bit_length_a(n);
/// Implements row radix bit length c (1 arg) -> int.
fn row_radix_bit_length_c(n:int)->int
  = n>=16?4+row_radix_bit_length_b(u32_shr(n,4)):row_radix_bit_length_b(n);
/// Implements row radix bit length d (1 arg) -> int.
fn row_radix_bit_length_d(n:int)->int
  = n>=256?8+row_radix_bit_length_c(u32_shr(n,8)):row_radix_bit_length_c(n);
/// Implements row radix bit length (1 arg) -> int.
fn row_radix_bit_length(n:int)->int
  = n>=65536?16+row_radix_bit_length_d(u32_shr(n,16)):row_radix_bit_length_d(n);
/// Packs two non-negative 31-bit values into one integer.
fn row_pack2(a:int,b:int)->int = a*2147483648+b;
/// Extracts the high 31-bit value packed by row_pack2.
fn row_hi(p:int)->int = p/2147483648;
/// Extracts the low 31-bit value packed by row_pack2.
fn row_lo(p:int)->int = p-(p/2147483648)*2147483648;
/// Executes row radix bound step (5 args) -> int.
fn row_radix_bound_step(lo:int,i:int,s:ints,fingerprint:int,sp:int)->int
  = let start=row_hi(sp),population=row_lo(sp),steps=row_radix_bit_length(population) in
    let next=u32_add(lo,u32_shl(1,u32_sub(u32_sub(steps,i),1))) in
    next<=population && ints_get(s,start+next-1,4294967295)<fingerprint?next:u32(lo);
/// Implements row radix lower (4 args) -> int.
fn row_radix_lower(s:ints,fingerprint:int,start:int,population:int)->int
  = let steps=row_radix_bit_length(population) in
    iterate(row_radix_bound_step,steps,0,s,fingerprint,row_pack2(start,population));
/// Implements row radix bound (2 args) -> int.
fn row_radix_bound(s:ints,fingerprint:int)->int
  = let tag=ints_get(s,0,0) in
    let population=ints_get(s,1,0) in
    let start=4+population*(tag==2?2:1) in
    tag<1 || tag>2 || population<0 || population>ints_len(s) || ints_get(s,2,0)!=0 || start+population>ints_len(s)?0:
    row_radix_lower(s,fingerprint,start,population);

// Segment-local traversal. The first eight words are the arena's
// reserved scratch, not payload. The receipt is status, segment,
// offset, depth, ordinal, visited nodes. No persistent node changes.
// Status 0 active, 1 candidate leaf, 2 absent, 3 cross segment,
// 4 invalid descriptor. At most 32 fingerprint bits can be consumed.
/// Implements row radix walk leaf (5 args) -> ints.
fn row_radix_walk_leaf(s:ints,h:int,at:int,tag:int,length:int)->ints
  = let count=ints_get(s,at+1,0) in
    let start=at+4+count*(tag==2?2:1) in
    count<0 || count>length || ints_get(s,at+2,0)!=0 || start+count!=at+length?ints_set(s,0,4):
    let lo=row_radix_lower(s,h,start,count) in
    lo>=count || ints_get(s,start+lo,0)!=h?ints_set(s,0,2):
    ints_set(ints_set(s,4,lo),0,1);
/// Implements row radix walk branch (6 args) -> ints.
fn row_radix_walk_branch(s:ints,h:int,at:int,tag:int,length:int,segment:int)->ints
  = let bits=tag-4 in
    let depth=ints_get(s,3,33) in
    depth+bits>32 || length<8 || length>6+2*u32_shl(1,bits)?ints_set(s,0,4):
    let digit=u32_and(u32_shr(h,32-depth-bits),u32_sub(u32_shl(1,bits),1)) in
    let child=6+2*digit in
    let next=ints_get(s,at+child,0) in
    child+2>length || next==0?ints_set(s,0,2):
    let offset=ints_get(s,at+child+1,0) in
    offset<32 || u32_and(offset,7)!=0?ints_set(s,0,4):
    ints_set(ints_set(ints_set(ints_set(s,1,next),2,offset),3,depth+bits),0,next==segment?0:3);
/// Executes row radix walk step (4 args) -> ints.
fn row_radix_walk_step(s:ints,i:int,h:int,segment:int)->ints
  = ints_get(s,0,4)!=0?s:
    let offset=ints_get(s,2,0) in
    let at=u32_shr(offset,2) in
    let tag=ints_get(s,at,0) in
    let length=ints_get(s,at+3,0) in
    offset<32 || u32_and(offset,7)!=0 || length<4 || at+length>ints_len(s)?ints_set(s,0,4):
    let counted=ints_set(s,5,u32_add(ints_get(s,5,0),1)) in
    tag==1 || tag==2?row_radix_walk_leaf(counted,h,at,tag,length):
    tag>=5 && tag<=8?row_radix_walk_branch(counted,h,at,tag,length,segment):ints_set(counted,0,4);
/// Implements row radix traverse (5 args) -> ints.
fn row_radix_traverse(s:ints,segment:int,nodeOffset:int,fingerprint:int,depth:int)->ints
  = ints_len(s)<8 || segment==0 || depth<0 || depth>32?s:
    let initial=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,0,0),1,segment),2,nodeOffset),3,depth),4,0),5,0) in
    iterate(row_radix_walk_step,33-depth,initial,fingerprint,segment);

// A row header owns occupancy/count followed by typed physical column
// coordinates. Tags 1/2/3 are signed32/signed64/boolean; tag 4 is
// an exact variable text column, tags 5/6 are integer columns with
// a compact auxiliary wide-value region.
/// Implements row page column at (2 args) -> int.
fn row_page_column_at(s:ints,column:int)->int
  = let at=5+3*column in
    column<0 || at+3>ints_len(s)?0:at;
/// Implements row page column valid (3 args) -> int.
fn row_page_column_valid(ok:int,i:int,patch:ints)->int
  = let at=3*i in
    let tag=ints_get(patch,at,0) in
    let segment=ints_get(patch,at+1,0) in
    let offset=ints_get(patch,at+2,0) in
    ok==0?0:tag>=1 && tag<=6 && segment!=0 && u32_and(offset,7)==0?1:0;
/// Writes/updates row page column store (4 args) -> ints.
fn row_page_column_store(s:ints,i:int,patch:ints,firstColumn:int)->ints
  = let at=5+3*(firstColumn+i) in
    let from=3*i in
    ints_set(ints_set(ints_set(s,at,ints_get(patch,from,0)),at+1,ints_get(patch,from+1,0)),at+2,ints_get(patch,from+2,0));
/// Implements row page columns patch (4 args) -> ints.
fn row_page_columns_patch(s:ints,patch:ints,firstColumn:int,columnCount:int)->ints
  = firstColumn<0 || columnCount<0 || 3*columnCount>ints_len(patch)
    || 5+3*(firstColumn+columnCount)>ints_len(s)?s:
    iterate(row_page_column_valid,columnCount,1,patch)==0?s:
    iterate(row_page_column_store,columnCount,s,patch,firstColumn);

// A single sparse variable-value representation for exact UTF-16
// strings and signed-magnitude base-65536 integers. Four presence
// words, count, count+1 offsets, then packed 16-bit payload units.
// A present empty span is distinct from an absent slot. During
// preparation the offset lane initially contains each value length;
// the machine checks the complete extent and converts it in place.
/// Implements row variable population (1 arg) -> int.
fn row_variable_population(s:ints)->int
  = row_page_popcount(ints_get(s,0,0))+row_page_popcount(ints_get(s,1,0))+
    row_page_popcount(ints_get(s,2,0))+row_page_popcount(ints_get(s,3,0));
/// Implements row variable sum (4 args) -> int.
fn row_variable_sum(total:int,i:int,s:ints,limit:int)->int
  = let size=ints_get(s,5+i,0) in
    total>limit || size<0 || size>limit-total?4294967295:u32_add(total,size);
/// Implements row variable offsets (3 args) -> ints.
fn row_variable_offsets(s:ints,i:int,count:int)->ints
  = let total=ints_get(s,5+count,0) in
    let size=ints_get(s,5+i,0) in
    ints_set(ints_set(s,5+i,total),5+count,u32_add(total,size));
/// Implements row variable build (1 arg) -> ints.
fn row_variable_build(s:ints)->ints
  = let count=ints_get(s,4,0) in
    ints_len(s)<6 || count>128 || count!=row_variable_population(s) || 6+count>ints_len(s)?s:
    let limit=2*(ints_len(s)-6-count) in
    let total=iterate(row_variable_sum,count,0,s,limit) in
    total>limit || limit-total>1?s:
    iterate(row_variable_offsets,count,ints_set(s,5+count,0),count);
/// Executes row variable rank step (3 args) -> int.
fn row_variable_rank_step(rank:int,i:int,s:ints)->int
  = u32_add(rank,row_page_popcount(ints_get(s,i,0)));
/// Implements row variable slot (2 args) -> int.
fn row_variable_slot(s:ints,slot:int)->int
  = slot<0 || slot>=128?0:
    let word=u32_shr(slot,5) in
    let bit=u32_shl(1,u32_and(slot,31)) in
    let value=ints_get(s,word,0) in
    u32_and(value,bit)==0?0:
    1+iterate(row_variable_rank_step,word,0,s)+row_page_popcount(u32_and(value,u32_sub(bit,1)));

// One domain-wide, GS-owned sorted span directory. Each record is
// [payload byte start, stride, slot count, segment id, header byte
// offset]. Directory base is a word coordinate in the same memory.
// Mutations report status at word 0; lookup returns
// [status,segment,header,slot,stride,slots] in words 0..5.
/// Implements row span dir start (3 args) -> int.
fn row_span_dir_start(s:ints,base:int,i:int)->int
  = ints_get(s,base+1+5*i,0);
/// Executes row span dir lower step (5 args) -> int.
fn row_span_dir_lower_step(lo:int,i:int,s:ints,bc:int,start:int)->int
  = let base=row_hi(bc),count=row_lo(bc),steps=row_radix_bit_length(count) in
    let next=u32_add(lo,u32_shl(1,u32_sub(u32_sub(steps,i),1))) in
    next<=count && row_span_dir_start(s,base,next-1)<start?next:lo;
/// Implements row span dir lower (4 args) -> int.
fn row_span_dir_lower(s:ints,base:int,count:int,start:int)->int
  = iterate(row_span_dir_lower_step,row_radix_bit_length(count),0,s,row_pack2(base,count),start);
/// Executes row span dir upper step (5 args) -> int.
fn row_span_dir_upper_step(lo:int,i:int,s:ints,bc:int,start:int)->int
  = let base=row_hi(bc),count=row_lo(bc),steps=row_radix_bit_length(count) in
    let next=u32_add(lo,u32_shl(1,u32_sub(u32_sub(steps,i),1))) in
    next<=count && row_span_dir_start(s,base,next-1)<=start?next:lo;
/// Implements row span dir upper (4 args) -> int.
fn row_span_dir_upper(s:ints,base:int,count:int,start:int)->int
  = iterate(row_span_dir_upper_step,row_radix_bit_length(count),0,s,row_pack2(base,count),start);
/// Executes row span dir shift right step (5 args) -> ints.
fn row_span_dir_shift_right_step(s:ints,i:int,base:int,count:int,at:int)->ints
  = let from=base+1+5*(count-i-1) in
    let to=from+5 in
    ints_set(ints_set(ints_set(ints_set(ints_set(s,to,ints_get(s,from,0)),
      to+1,ints_get(s,from+1,0)),to+2,ints_get(s,from+2,0)),
      to+3,ints_get(s,from+3,0)),to+4,ints_get(s,from+4,0));
/// Executes row span dir shift left step (4 args) -> ints.
fn row_span_dir_shift_left_step(s:ints,i:int,base:int,at:int)->ints
  = let from=base+1+5*(at+i+1) in
    let to=from-5 in
    ints_set(ints_set(ints_set(ints_set(ints_set(s,to,ints_get(s,from,0)),
      to+1,ints_get(s,from+1,0)),to+2,ints_get(s,from+2,0)),
      to+3,ints_get(s,from+3,0)),to+4,ints_get(s,from+4,0));
/// Executes row span dir mul step (5 args) -> int.
fn row_span_dir_mul_step(acc:int,i:int,count:int,stride:int,limit:int)->int
  = acc<0?acc:
    u32_and(count,u32_shl(1,i))==0?acc:
    stride>u32_shr(limit,i)?-1:
    let k=u32_shl(stride,i) in
    k>limit-acc?-1:u32_add(acc,k);
/// Implements row span dir fits (3 args) -> bool.
fn row_span_dir_fits(count:int,stride:int,limit:int)->bool
  = count<=0?true:
    stride<0 || limit<0?false:
    count<=128 && iterate(row_span_dir_mul_step,8,0,count,stride,limit)>=0;
/// Implements row span directory insert (5 args; packed pairs) -> ints.
fn row_span_directory_insert(s:ints,bc:int,start:int,ss:int,sh:int)->ints
  = let base=row_hi(bc),capacity=row_lo(bc),stride=row_hi(ss),slots=row_lo(ss),segment=row_hi(sh),header=row_lo(sh) in
    let count=ints_get(s,base,0) in
    let at=row_span_dir_lower(s,base,count,start) in
    let bytesLimit=u32_mul(ints_len(s),4) in
    let valid=base>=8 && capacity>0 && base+1+5*capacity<=ints_len(s) &&
      count>=0 && count<=capacity && start==header+32 && header>=32 &&
      u32_and(header,7)==0 && stride>=8 && u32_and(stride,7)==0 &&
      slots>=1 && slots<=128 && segment>0 &&
      start<=bytesLimit && row_span_dir_fits(slots,stride,bytesLimit-start) in
    !valid || count>=capacity ||
      (at<count && row_span_dir_start(s,base,at)==start)?ints_set(s,0,2):
    let shifted=iterate(row_span_dir_shift_right_step,count-at,s,base,count,at) in
    let p=base+1+5*at in
    let updated=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(shifted,p,start),p+1,stride),
      p+2,slots),p+3,segment),p+4,header),base,count+1) in ints_set(updated,0,1);
/// Implements row span directory remove (5 args) -> ints.
fn row_span_directory_remove(s:ints,base:int,start:int,segment:int,header:int)->ints
  = let count=ints_get(s,base,0) in
    base<8 || count<=0 || base+1+5*count>ints_len(s)?ints_set(s,0,2):
    let at=row_span_dir_lower(s,base,count,start) in
    let p=base+1+5*at in
    at>=count || row_span_dir_start(s,base,at)!=start ||
      ints_get(s,p+3,0)!=segment || ints_get(s,p+4,0)!=header?ints_set(s,0,2):
    let shifted=iterate(row_span_dir_shift_left_step,count-at-1,s,base,at) in
    let last=base+1+5*(count-1) in
    let updated=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(shifted,last,0),last+1,0),
      last+2,0),last+3,0),last+4,0),base,count-1) in ints_set(updated,0,1);
/// Executes row span dir slot step (5 args) -> int.
fn row_span_dir_slot_step(lo:int,i:int,delta:int,stride:int,slots:int)->int
  = let next=u32_add(lo,u32_shl(1,6-i)) in
    next<=slots && row_span_dir_fits(next,stride,delta)?next:lo;
/// Implements row span dir slot (3 args) -> int.
fn row_span_dir_slot(delta:int,stride:int,slots:int)->int
  = iterate(row_span_dir_slot_step,7,0,delta,stride,slots);
/// Reads/parses row span directory lookup (5 args) -> ints.
fn row_span_directory_lookup(s:ints,base:int,capacity:int,offset:int,bytes:int)->ints
  = let count=ints_get(s,base,0) in
    base<8 || capacity<=0 || count<0?ints_set(s,0,4):
    count==0?ints_set(s,0,2):
    count>capacity || base+1+5*count>ints_len(s) || bytes<=0 || offset<32?ints_set(s,0,4):
    let upper=row_span_dir_upper(s,base,count,offset) in
    upper==0?ints_set(s,0,2):
    let p=base+1+5*(upper-1) in
    let start=ints_get(s,p,0) in
    let stride=ints_get(s,p+1,0) in
    let slots=ints_get(s,p+2,0) in
    let segment=ints_get(s,p+3,0) in
    let header=ints_get(s,p+4,0) in
    let bytesLimit=u32_mul(ints_len(s),4) in
    let shapeOk=segment!=0 && stride>=8 && u32_and(stride,7)==0 &&
      slots>=1 && slots<=128 && header>=32 && u32_and(header,7)==0 &&
      start<=bytesLimit && offset>=start && row_span_dir_fits(slots,stride,bytesLimit-start) in
    !shapeOk?ints_set(s,0,4):
    let spanBytes=u32_mul(stride,slots) in
    let spanEnd=start+spanBytes in
    let delta=u32_sub(offset,start) in
    let slot=row_span_dir_slot(delta,stride,slots) in
    let headerWord=u32_shr(header,2)+u32_shr(slot,5) in
    let bit=u32_shl(1,u32_and(slot,31)) in
    let live=u32_and(ints_get(s,headerWord,0),bit)!=0 in
    let valid=headerWord<ints_len(s) && slot<slots && u32_mul(slot,stride)==delta &&
      bytes<=stride && delta<=spanBytes-bytes && live in
    offset>=spanEnd?ints_set(s,0,2):
    valid?ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,0,1),1,segment),
      2,header),3,slot),4,stride),5,slots):ints_set(s,0,4);

