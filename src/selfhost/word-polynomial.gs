// Exact polynomial FUNCTIONS in Z/(2^32), in the falling-factorial
// basis. 34! has valuation 32; all higher coordinates vanish.
// Owned record: A[0:34], B[34:68], samples[68:102],
// differences[102:136], coefficients[136:170], status[170],
// inverse odd factorial[171], optional lane data[172:].
/// Computes word-polynomial wp dimension.
fn wp_dimension()->int ensures result==34;
/// Computes word-polynomial wp workspace word count.
fn wp_workspace_words()->int ensures result==172;
/// Computes word-polynomial wp status word.
fn wp_status_word()->int ensures result==170;
/// Computes updated state for word-polynomial wp workspace.
fn wp_workspace()->ints ensures ints_len(result)==172
  = ints(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);
/// Runs iteration for word-polynomial wp get.
fn wp_get(s:ints,i:int)->int=u32(ints_get(s,i,0));
/// Updates state for word-polynomial wp copy step.
fn wp_copy_step(s:ints,i:int,d:int,b:int)->ints=ints_set(s,d+i,wp_get(s,b+i));
/// Computes updated state for word-polynomial wp copy.
fn wp_copy(s:ints,d:int,b:int)->ints=iterate(wp_copy_step,34,s,d,b);
/// Computes updated state for word-polynomial wp zero.
fn wp_zero(s:ints,b:int)->ints=iterate(arena_zero_at,34,s,b);
/// Runs iteration for word-polynomial wp degree step.
fn wp_degree_step(d:int,i:int,s:ints,b:int)->int=wp_get(s,b+i)==0?d:i;
/// Runs iteration for word-polynomial wp degree.
fn wp_degree(s:ints,b:int)->int=iterate(wp_degree_step,34,0,s,b);
/// Runs iteration for word-polynomial wp eval step.
fn wp_eval_step(y:int,i:int,s:ints,bd:int,x:int)->int
  = let b=u32_shr(bd,6) in
    let d=u32_and(bd,63) in
    let k=d-i in u32_add(wp_get(s,b+k),u32_mul(y,u32_sub(x,k)));
/// Runs iteration for word-polynomial wp eval.
fn wp_eval(s:ints,b:int,d:int,x:int)->int=iterate(wp_eval_step,d+1,0,s,b*64+d,x);
/// Computes word-polynomial wp value.
fn wp_value(s:ints,x:int)->int=wp_eval(s,0,wp_degree(s,0),x);

// v2(k!) and odd part of k for k<=33. The latter is only called
// for positive k. No division by an even residue is performed.
/// Computes word-polynomial wp valuation.
fn wp_valuation(k:int)->int
  = u32_shr(k,1)+u32_shr(k,2)+u32_shr(k,3)+u32_shr(k,4)+u32_shr(k,5);
/// Runs iteration for word-polynomial wp strip step.
fn wp_strip_step(x:int,i:int)->int=u32_and(x,1)==0?u32_shr(x,1):x;
/// Runs iteration for word-polynomial wp odd.
fn wp_odd(k:int)->int=iterate(wp_strip_step,5,k);
/// Runs iteration for word-polynomial wp inv step.
fn wp_inv_step(x:int,i:int,a:int)->int=u32_mul(x,u32_sub(2,u32_mul(a,x)));
/// Runs iteration for word-polynomial wp inverse.
fn wp_inverse(a:int)->int=iterate(wp_inv_step,5,1,a);
/// Updates state for word-polynomial wp difference.
fn wp_difference(s:ints,i:int)->ints=ints_set(s,102+i,u32_sub(wp_get(s,103+i),wp_get(s,102+i)));
/// Computes updated state for word-polynomial wp normal step.
fn wp_normal_step(s:ints,k:int)->ints
  = let shift=wp_valuation(k) in
    let y=wp_get(s,102) in
    let inverse=wp_get(s,171) in
    let mask=u32_shr(4294967295,shift) in
    let residue=u32_and(u32_mul(u32_shr(y,shift),inverse),mask) in
    let valid=u32_and(y,u32_sub(u32_shl(1,shift),1))==0 in
    let t=ints_set(ints_set(s,136+k,residue),170,valid?wp_get(s,170):0) in
    let v=ints_set(t,171,u32_mul(inverse,wp_inverse(wp_odd(k+1)))) in
    iterate(wp_difference,33-k,v);
/// Updates state for word-polynomial wp verify step.
fn wp_verify_step(s:ints,i:int,d:int)->ints
  = wp_eval(s,136,d,i)==wp_get(s,68+i)?s:ints_set(s,170,0);
/// Updates state for word-polynomial wp verify.
fn wp_verify(s:ints)->ints=iterate(wp_verify_step,34,s,wp_degree(s,136));
/// Updates state for word-polynomial wp normal.
fn wp_normal(s:ints)->ints
  = wp_verify(iterate(wp_normal_step,34,ints_set(ints_set(wp_copy(s,102,68),170,1),171,1)));
/// Computes updated state for word-polynomial wp publish.
fn wp_publish(s:ints,d:int)->ints=wp_get(s,170)==1?wp_copy(s,d,136):s;
/// Updates state for word-polynomial wp canonical.
fn wp_canonical(s:ints)->ints=wp_publish(wp_normal(wp_copy(s,68,0)),0);
/// Updates state for word-polynomial wp sample.
fn wp_sample(s:ints,i:int,ada:int,bdb:int)->ints
  = let a=u32_shr(ada,6) in
    let da=u32_and(ada,63) in
    let b=u32_shr(bdb,6) in
    let db=u32_and(bdb,63) in
    ints_set(s,68+i,wp_eval(s,a,da,wp_eval(s,b,db,i)));
/// Computes updated state for word-polynomial wp compose at.
fn wp_compose_at(s:ints,a:int,b:int,d:int)->ints
  = wp_publish(wp_normal(iterate(wp_sample,34,s,a*64+wp_degree(s,a),b*64+wp_degree(s,b))),d);
/// Computes updated state for word-polynomial wp compose.
fn wp_compose(s:ints)->ints=wp_compose_at(s,0,34,0);

// Binary powering of an endomorphism. The accumulated function is A,
// the current square B. Invalid normalization never publishes a result.
/// Computes updated state for word-polynomial wp power next.
fn wp_power_next(s:ints,r:int)->ints
  = wp_get(s,170)==1 && u32_shr(r,1)!=0?wp_compose_at(s,34,34,34):s;
/// Computes updated state for word-polynomial wp power bit.
fn wp_power_bit(s:ints,i:int,n:int)->ints
  = wp_get(s,170)==0?s:
    let r=u32_shr(n,i) in
    r==0?s:wp_power_next(u32_and(r,1)==1?wp_compose_at(s,34,0,0):s,r);
/// Updates state for word-polynomial wp power.
fn wp_power(s:ints,n:int)->ints
  = iterate(wp_power_bit,32,ints_set(ints_set(wp_zero(wp_copy(s,34,0),0),1,1),170,1),n);

// Portable data route: compute one shared operator, then apply it
// directly to the lane region. No target-specific SIMD is required.
/// Updates state for word-polynomial wp apply step.
fn wp_apply_step(s:ints,i:int,d:int)->ints
  = ints_set(s,172+i,wp_eval(s,0,d,wp_get(s,172+i)));
/// Computes updated state for word-polynomial wp apply.
fn wp_apply(s:ints)->ints=iterate(wp_apply_step,ints_len(s)-172,s,wp_degree(s,0));
/// Computes updated state for word-polynomial wp apply valid.
fn wp_apply_valid(s:ints)->ints=wp_get(s,170)==1?wp_apply(s):s;
/// Computes updated state for word-polynomial wp transform.
fn wp_transform(s:ints,n:int)->ints=wp_apply_valid(wp_power(s,n));
