/// Exact JSON integer transport in the existing GS signed radix-65536 format.
/// Decode publishes status, slot start=6 and used limb count in words 0..2;
/// slot word 6 is sign (0/1), followed by little-endian u16 limbs. Integer zero
/// has no used limbs and sign zero. Decimal fractions/exponents remain lossless
/// source spans in json_parse; this entry converts integer-spelled spans only.
fn json_integer_cell(s:ints,i:int)->ints =
  let value=10*ints_get(s,7+i,0)+ints_get(s,3,0) in
  ints_set(ints_set(s,7+i,u32_and(value,65535)),3,u32_shr(value,16));
/// Propagate decimal carry across JSON integer limb buffer.
fn json_integer_carry(s:ints)->ints =
  let carry=ints_get(s,3,0) in
  let count=arena_get(s,2) in
  carry==0 ? s : count>=ints_len(s)-7 ? utf8_fail(s,3) :
    ints_set(ints_set(s,7+count,carry),2,count+1);
/// Accumulate one ASCII digit into JSON integer accumulator.
fn json_integer_digit(s:ints,i:int,input:ints,start:int)->ints =
  arena_get_d3(s,0)!=1 ? s :
  let digit=arena_packed_byte(input,start+i)-48 in
  digit<0 || digit>9 ? utf8_fail(s,2) :
  json_integer_carry(iterate(json_integer_cell,arena_get(s,2),ints_set(s,3,digit)));
/// Apply sign and finalize decoded JSON integer state.
fn json_integer_decode_finish(s:ints,negative:bool)->ints =
  arena_get_d3(s,0)!=1 ? s : ints_set(bi_finish(s,6,arena_get(s,2),negative),3,0);
/// Decode ASCII decimal slice into JSON integer state.
fn json_integer_decode(s:ints,input:ints,n:int,start:int,end:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<7 ? utf8_fail(s,3) :
    n<0 || n>4*ints_len(input) || start<0 || end>n || end<=start ? utf8_fail(s,2) :
    let negative=arena_packed_byte(input,start)==45 in
    let first=start+(negative?1:0) in
    first>=end || !json_digit(arena_packed_byte(input,first)) ||
      (arena_packed_byte(input,first)==48 && end-first!=1) ? utf8_fail(s,2) :
    json_integer_decode_finish(iterate(json_integer_digit,end-first,
      ints_set(ints_set(utf8_init(s),1,6),6,0),input,first),negative);

/// Exact division by ten of a radix-65536 cell plus remainder (0..655359).
/// Reuse the compiler's exact source-owned byte quotient, as integer-limbs.gs
/// already does: q=256*floor(value/2560)+floor((value mod 2560)/10).
fn json_integer_tenth(value:int)->int =
  let high=xc_digit(value,2560) in 256*high+xc_digit(value-2560*high,10);
/// Copy JSON integer limb slice into working buffer.
fn json_integer_copy(s:ints,i:int,input:ints,a:int)->ints =
  arena_get_d3(s,0)!=1 ? s :
  let limb=ints_get(input,a+1+i,-1) in
  limb<0 || limb>65535 ? utf8_fail(s,2) : ints_set(s,6+i,limb);
/// Divide JSON integer magnitude by 10 for decimal emission.
fn json_integer_divide(s:ints,i:int,count:int)->ints =
  let at=6+count-1-i in
  let value=65536*ints_get(s,3,0)+ints_get(s,at,0) in
  let quotient=json_integer_tenth(value) in
  ints_set(ints_set(s,at,quotient),3,value-10*quotient);
/// Append next remainder decimal digit to output buffer.
fn json_integer_emit_digit(s:ints)->ints =
  let remainder=ints_get(s,3,0) in
  let count=bi_used(s,5,ints_get(s,4,0)) in
  utf8_push(ints_set(s,4,count),48+remainder);
/// Execute one decimal conversion step for JSON integer.
fn json_integer_decimal_step(s:ints,i:int)->ints =
  arena_get_d3(s,0)!=1 || ints_get(s,4,0)==0 ? s :
  json_integer_emit_digit(iterate(json_integer_divide,ints_get(s,4,0),ints_set(s,3,0),ints_get(s,4,0)));
/// Swap symmetric digit pair while reversing decimal output.
fn json_integer_reverse_step(s:ints,i:int,start:int,count:int)->ints =
  i>=count-1-i ? s :
  let a=ints_get(s,start+i,0) in
  let b=ints_get(s,start+count-1-i,0) in
  ints_set(ints_set(s,start+i,b),start+count-1-i,a);
/// Reverse emitted JSON integer digits into MSB-first order.
fn json_integer_reverse(s:ints)->ints =
  arena_get_d3(s,0)!=1 ? s :
  ints_set(ints_set(ints_set(iterate(json_integer_reverse_step,arena_get(s,2),s,
    ints_get(s,1,6),arena_get(s,2)),3,0),4,0),5,0);
/// Finalize encoded JSON integer output state.
fn json_integer_encode_finish(s:ints)->ints =
  json_integer_reverse(ints_get(s,5,0)==1 ? utf8_push(s,45) : s);
/// Emit all decimal digits of JSON integer magnitude.
fn json_integer_encode_digits(s:ints,count:int)->ints =
  arena_get_d3(s,0)!=1 ? s :
  json_integer_encode_finish(count==0 ? utf8_push(s,48) : iterate(json_integer_decimal_step,5*count,s));
/// Initialize JSON integer decimal encoder state and sign.
fn json_integer_encode_start(s:ints,input:ints,a:int,count:int,negative:bool)->ints =
  ints_len(s)<6+count ? utf8_fail(s,3) :
  json_integer_encode_digits(iterate(json_integer_copy,count,
    ints_set(ints_set(ints_set(utf8_init(s),1,6+count),4,count),5,negative && count>0?1:0),input,a),count);
/// Encode JSON integer value slice as ASCII decimal bytes.
fn json_integer_encode(s:ints,input:ints,a:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<6 ? utf8_fail(s,3) :
    a<0 || n<0 || a>=ints_len(input) || n>ints_len(input)-a-1 ||
      (ints_get(input,a,-1)!=0 && ints_get(input,a,-1)!=1) ? utf8_fail(s,2) :
    json_integer_encode_start(s,input,a,bi_used(input,a,n),ints_get(input,a,0)==1);
