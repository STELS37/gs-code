// Direct integer-key directory page. Physical coordinates are nonnegative
// slot addresses plus one (zero is absent). The host directory and the
// standalone backend share this page geometry and batched update law.
// The right half carries slot replacements; the left half their offsets.
/// Returns the fixed slot width (128) of a primary key directory page.
fn primary_key_page_width()->int ensures result==128;
/// Returns the access threshold (32) for promoting a primary key entry.
fn primary_key_page_promote()->int ensures result==32;
/// Returns the access threshold (16) for demoting a primary key entry.
fn primary_key_page_demote()->int ensures result==16;
/// Maps a key to its page slot index in range 0..127 via bitmask.
fn primary_key_page_slot(key:int)->int = u32_and(key,127);
/// Reads the value stored at the masked slot for key in page s.
fn primary_key_page_get(s:ints,key:int)->int
  = ints_get(s,primary_key_page_slot(key),0);
/// Writes value into page slot at if index is within [0, 128).
fn primary_key_page_write(s:ints,at:int,value:int)->ints
  = at<0 || at>=128?s:ints_set(s,at,value);
/// Applies one packed patch entry from offsets 128+i and 256+i to page s.
fn primary_key_page_step(s:ints,i:int)->ints
  = primary_key_page_write(s,ints_get(s,128+i,128),ints_get(s,256+i,0));
/// Applies n packed patch entries sequentially onto primary key page s.
fn primary_key_page_apply(s:ints,n:int)->ints
  = iterate(primary_key_page_step,n,s);

// Independent owned destination and borrowed interleaved patch.
/// Applies one interleaved (slot, value) pair from borrowed patch buffer to page s.
fn primary_key_resident_step(s:ints,i:int,patch:ints)->ints
  = primary_key_page_write(s,ints_get(patch,2*i,128),ints_get(patch,2*i+1,0));
/// Applies n interleaved patch entries to page s with bounds validation.
fn primary_key_page_resident(s:ints,patch:ints,n:int)->ints
  = ints_len(s)<128 || n<0 || n>128 || ints_len(patch)<2*n?s:
    iterate(primary_key_resident_step,n,s,patch);


// Fingerprints are transient physical hints, never key equality.
// Stream the exact UTF-16 coordinates of a canonical key; the caller
// always verifies a matching fingerprint against its authoritative row.
/// Performs one FNV-style multiply-xor mixing step over element i of buffer s.
fn primary_key_hash_step(state:int,i:int,s:ints)->int
  = u32_mul(u32_xor(state,ints_get(s,i,0)),16777619);
/// Hashes count words of buffer s starting from seed state.
fn primary_key_hash(s:ints,count:int,seed:int)->int
  = iterate(primary_key_hash_step,count,u32(seed),s);
/// Applies Murmur-style avalanche finalization to a 32-bit hash state.
fn primary_key_hash_finish(state:int)->int
  = let a=u32_mul(u32_xor(state,u32_shr(state,16)),2246822507) in
    let b=u32_mul(u32_xor(a,u32_shr(a,13)),3266489909) in
    u32_xor(b,u32_shr(b,16));
/// Computes finalized 32-bit fingerprint for count words of buffer s and seed.
fn primary_key_fingerprint(s:ints,count:int,seed:int)->int
  = primary_key_hash_finish(primary_key_hash(s,count,seed));
