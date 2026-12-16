// HTTP text ingress composes the existing GS UTF-8 state machine with
// the canonical HTTP framing kernel. Chunk boundaries never split a
// logical Unicode stream. There is no host string decoding or helper process.
// The borrowed request remains untouched. Packed body words are moved to a
// disjoint tail in the same owned arena while UTF-16 units grow from word 48.
// Result 0..5 follows utf8.gs; word 26 is a relative body error position;
// words 32..47 retain the original HTTP public header. Status 7 is UTF-8
// failure; HTTP statuses 2..6 retain their original meanings.
fn h1_text_metadata_step(s:ints,i:int)->ints = ints_set(s,32+i,h1_get(s,i));
fn h1_text_metadata(s:ints)->ints = iterate(h1_text_metadata_step,16,s);
fn h1_text_move(s:ints,i:int,base:int)->ints = ints_set(s,base+i,h1_get(s,48+i));
fn h1_text_zero_tail(s:ints,i:int,start:int)->ints = ints_set(s,start+i,0);
fn h1_text_clear(s:ints,start:int)->ints = iterate(h1_text_zero_tail,ints_len(s)-start,s,start);
fn h1_text_reject(s:ints,code:int)->ints =
  h1_text_clear(ints_set(ints_set(ints_set(ints_set(s,0,code),1,48),2,0),3,0),48);
fn h1_text_note(s:ints,i:int)->ints = utf8_status(s)==1?s:ints_set(s,26,i);
fn h1_text_decode_step(s:ints,i:int,base:int)->ints =
  utf8_status(s)!=1?s:
  let c=h1_byte(s,4*base+i) in
    h1_text_note(utf8_pending(s)==0?utf8_decode_lead(s,c):utf8_decode_tail(s,c),i);
fn h1_text_finish(s:ints)->ints =
  utf8_status(s)==1?h1_text_clear(s,48+utf8_count(s)):
    h1_text_reject(s,utf8_status(s)==3?5:7);
fn h1_text_eof(s:ints,n:int)->ints =
  h1_text_finish(utf8_status(s)==1?h1_text_note(utf8_finish(s),n):s);
fn h1_text_decode(s:ints,base:int,n:int)->ints =
  h1_text_eof(iterate(h1_text_decode_step,n,
    ints_set(utf8_init(iterate(h1_zero,32,s)),1,48),base),n);
fn h1_text_from_request(s:ints)->ints =
  let status=h1_get(s,0),n=h1_get(s,3),base=ints_len(s)-h1_words(n) in
  status!=1?h1_text_reject(h1_text_metadata(s),status):
  ints_len(s)<48+n+h1_words(n)?h1_text_reject(h1_text_metadata(s),5):
    h1_text_decode(h1_text_metadata(iterate(h1_text_move,h1_words(n),s,base)),base,n);
fn h1_text_request(s:ints,input:ints,n:int)->ints =
  h1_text_from_request(h1_finish(h1_body(h1_head(s,input,n),input,n),n));
fn http1_text_body(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_text_request(s,input,n);

// A second projection packs the same exact code units as UTF-16LE. The
// existing outputSpan transport can write these bytes directly to a native
// text consumer. Neither a BOM nor a replacement character is inserted.
fn h1_text_pack_step(s:ints,i:int)->ints =
  let c=h1_get(s,48+i),word=48+u32_shr(i,1) in
  ints_set(s,word,u32_and(i,1)==0?c:u32_or(h1_get(s,word),u32_shl(c,16)));
fn h1_text_packed_words(n:int)->int = u32_shr(n,1)+u32_and(n,1);
fn h1_text_pack_done(s:ints,n:int)->ints =
  ints_set(ints_set(h1_text_clear(s,48+h1_text_packed_words(n)),1,192),3,2*n);
fn h1_text_pack(s:ints)->ints =
  utf8_status(s)!=1?s:
    h1_text_pack_done(iterate(h1_text_pack_step,utf8_count(s),s),utf8_count(s));
fn http1_utf16le(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_text_pack(h1_text_request(s,input,n));
