// SCRAM-SHA-256 / SCRAM-SHA-256-PLUS client state machine, RFC 5802/7677.
// Compose sha256.gs, stdlib/pbkdf2.gs and stdlib/wire.gs before this source.
// Prepared UTF-8 usernames and password bytes enter through borrowed regions.
// Nonces and channel-binding bytes come from the caller's connection context.
// State is caller-owned packed LE u32. Header: status, message byte offset,
// message byte count, phase. Phases: 1 first, 2 proof, 3 authenticated, 4 failed.
// Status: 1 success, 2 malformed/geometry, 3 capacity, 4 wrong phase,
// 5 nonce mismatch, 6 iteration budget, 7 server error, 8 bad server signature.
// Scratch: 0..223 SHA/PBKDF2, 224..231 salted password, 232..239 verifier,
// 240..255 keys/proof, 256..271 session metadata, 272..287 label/decoder.
// Session messages start at byte 1152. No password survives continue().
fn scram_header()->int ensures result==288;
fn scram_magic()->int ensures result==1196643139;
fn scram_status(s:ints)->int=ints_get(s,0,3);
fn scram_fail(s:ints,code:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(iterate(sha256_zero_word,ints_len(s),s,0),0,code),3,4);
fn scram_geometry(input:ints,n:int)->bool=n>=0&&n<=4294967295&&n<=4*ints_len(input);
fn scram_window(input:ints,base:int,n:int)->bool =
  base>=0&&base<=4294967295&&scram_geometry(input,n)&&base<=4*ints_len(input)-n&&base<=4294967295-n;
fn scram_out(s:ints,start:int)->ints=ints_set(ints_set(ints_set(s,0,1),1,start),2,0);
fn scram_push(s:ints,c:int)->ints =
  scram_status(s)!=1?s:
  let at=ints_get(s,1,0)+ints_get(s,2,0) in
  at<0||at>=4*ints_len(s)?scram_fail(s,3):ints_set(wire_put(s,at,c),2,ints_get(s,2,0)+1);
fn scram_input_step(s:ints,i:int,input:ints,start:int)->ints=scram_push(s,wire_byte(input,start+i));
fn scram_self_step(s:ints,i:int,start:int)->ints=scram_push(s,wire_byte(s,start+i));
fn scram_copy_step(s:ints,i:int,input:ints,dst:int)->ints=wire_put(s,dst+i,wire_byte(input,i));
fn scram_nonce_step(ok:int,i:int,input:ints,start:int)->int =
  let c=wire_byte(input,start+i) in ok==1&&c>=33&&c<=126&&c!=44?1:0;
// Compact validation-only UTF-8 automaton, including overlong, surrogate
// and >U+10FFFF exclusions. Unlike decoding, it needs no output allocation.
fn scram_utf8_step(state:int,i:int,input:ints,base:int)->int =
  let c=wire_byte(input,base+i),pending=u32_and(state,3),lo=u32_and(u32_shr(state,2),255),hi=u32_shr(state,10) in
  state<0?-1:state!=0?(c<lo||c>hi?-1:pending==1?0:pending-1+512+195584):
  c>=1&&c<=127?0:c>=194&&c<=223?1+512+195584:
  c>=224&&c<=239?2+4*(c==224?160:128)+1024*(c==237?159:191):
  c>=240&&c<=244?3+4*(c==240?144:128)+1024*(c==244?143:191):-1;
fn scram_utf8_range(input:ints,base:int,n:int)->bool=iterate(scram_utf8_step,n,0,input,base)==0;
fn scram_utf8(input:ints,n:int)->bool=scram_utf8_range(input,0,n);
fn scram_escape_count(n:int,i:int,input:ints)->int =
  let c=wire_byte(input,i) in n+(c==44||c==61?3:1);
fn scram_escape_step(s:ints,i:int,input:ints)->ints =
  let c=wire_byte(input,i) in c==44?scram_push(scram_push(scram_push(s,61),50),67):
  c==61?scram_push(scram_push(scram_push(s,61),51),68):scram_push(s,c);
fn scram_type_step(ok:int,i:int,input:ints)->int =
  let c=wire_byte(input,i) in ok==1&&(wire_alnum(c)||c==45||c==46)?1:0;
fn scram_begin_ready(s:ints,user:ints,userBytes:int,nonce:ints,nonceBytes:int,channelType:ints,typeBytes:int,channel:ints,channelBytes:int,flag:int,escaped:int)->ints =
  let gs2=flag==2?typeBytes+4:3,first=5+escaped+nonceBytes,total=gs2+first,
    channelAt=1152+4*sha256_packed_words(total),end=sha256_packed_words(channelAt+channelBytes) in
  total>4294966143||channelAt+channelBytes>4294967295||end>ints_len(s)?scram_fail(s,3):
  let clean=scram_out(iterate(sha256_zero_word,ints_len(s),s,0),1152),
    header=flag==2?scram_push(scram_push(iterate(scram_input_step,typeBytes,
      scram_push(scram_push(clean,112),61),channelType,0),44),44):scram_push(scram_push(scram_push(clean,flag==0?110:121),44),44),
    named=iterate(scram_escape_step,userBytes,scram_push(scram_push(header,110),61),user),
    firstMessage=iterate(scram_input_step,nonceBytes,scram_push(scram_push(scram_push(named,44),114),61),nonce,0),
    bound=iterate(scram_copy_step,channelBytes,firstMessage,channel,channelAt) in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(bound,
    3,1),256,scram_magic()),257,1),258,gs2),259,first),260,5+escaped),261,nonceBytes),262,channelAt),263,channelBytes),264,end);
fn scram_begin(s:ints,user:ints,userBytes:int,nonce:ints,nonceBytes:int,channelType:ints,typeBytes:int,channel:ints,channelBytes:int,flag:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<288?scram_fail(s,3):
    !scram_geometry(user,userBytes)||!scram_geometry(nonce,nonceBytes)||!scram_geometry(channelType,typeBytes)||
    !scram_geometry(channel,channelBytes)||nonceBytes==0||flag<0||flag>2||
    (flag!=2&&(typeBytes!=0||channelBytes!=0))||(flag==2&&(typeBytes==0||channelBytes==0))?scram_fail(s,2):
    !scram_utf8(user,userBytes)||iterate(scram_nonce_step,nonceBytes,1,nonce,0)!=1||
    iterate(scram_type_step,typeBytes,1,channelType)!=1?scram_fail(s,2):
    scram_begin_ready(s,user,userBytes,nonce,nonceBytes,channelType,typeBytes,channel,channelBytes,flag,
      iterate(scram_escape_count,userBytes,0,user));

// Attribute grammar is ordered for r/s/i and v-or-e; unknown optional
// extensions retain their exact bytes in the authenticated transcript.
// Two bitsets track every ASCII letter, so duplicate unknown attributes
// cannot hide ambiguous protocol fields either.
fn scram_alpha(c:int)->bool=(c>=65&&c<=90)||(c>=97&&c<=122);
fn scram_attribute(s:ints,end:int,kind:int)->ints =
  let key=ints_get(s,5,0),start=ints_get(s,6,0),count=ints_get(s,7,0),n=end-start,
    index=key<=90?key-65:key-71,slot=index<32?8:9,mask=u32_shl(1,u32_and(index,31)),
    seen=ints_get(s,slot,0) in
  key==109||n<0||(n==0&&!(kind==0&&count==1&&key==115))||u32_and(seen,mask)!=0||
    (kind==0&&((count==0&&key!=114)||(count==1&&key!=115)||(count==2&&key!=105)))||
    (kind==1&&((count==0&&key!=118&&key!=101)||(count>0&&(key==118||key==101))))?scram_fail(s,2):
  let marked=ints_set(ints_set(s,slot,u32_or(seen,mask)),7,count+1) in
  kind==1&&count==0?ints_set(ints_set(ints_set(marked,10,start),11,n),12,key):
  kind==0&&count<3?ints_set(ints_set(marked,10+2*count,start),11+2*count,n):marked;
fn scram_parse_step(s:ints,i:int,input:ints,kind:int,base:int)->ints =
  scram_status(s)!=1?s:
  let at=base+i,c=wire_byte(input,at),phase=ints_get(s,4,0) in
  phase==0?(scram_alpha(c)?ints_set(ints_set(s,4,1),5,c):scram_fail(s,2)):
  phase==1?(c==61?ints_set(ints_set(s,4,2),6,at+1):scram_fail(s,2)):
  c==44?ints_set(scram_attribute(s,at,kind),4,0):c==0?scram_fail(s,2):s;
fn scram_parse_count(s:ints,kind:int)->ints =
  scram_status(s)!=1?s:ints_get(s,7,0)<(kind==0?3:1)?scram_fail(s,2):s;
fn scram_parse_end(s:ints,n:int,kind:int)->ints =
  scram_status(s)!=1?s:ints_get(s,4,0)!=2?scram_fail(s,2):
  scram_parse_count(scram_attribute(s,n,kind),kind);
fn scram_parse_range(s:ints,input:ints,base:int,n:int,kind:int)->ints =
  scram_parse_end(iterate(scram_parse_step,n,ints_set(iterate(sha256_zero_word,16,s,0),0,1),input,kind,base),base+n,kind);
fn scram_parse(s:ints,input:ints,n:int,kind:int)->ints = scram_parse_range(s,input,0,n,kind);
fn scram_decimal_step(v:int,i:int,input:ints,start:int)->int =
  let c=wire_byte(input,start+i) in
  v<0||c<48||c>57||(i==0&&c==48)||v>429496729||(v==429496729&&c>53)?-1:u32_add(u32_mul(v,10),c-48);
fn scram_prefix_step(v:int,i:int,s:ints,input:ints,source:int,target:int)->int =
  u32_or(v,u32_xor(wire_byte(s,source+i),wire_byte(input,target+i)));
fn scram_initial_state(s:ints)->bool =
  let gs2=ints_get(s,258,0),first=ints_get(s,259,0),offset=ints_get(s,260,0),nonce=ints_get(s,261,0),
    channel=ints_get(s,262,0),bound=ints_get(s,263,0),end=ints_get(s,264,0) in
  ints_len(s)>=288&&ints_get(s,256,0)==scram_magic()&&ints_get(s,257,0)==1&&
  gs2>=3&&first>=5&&offset>=5&&nonce>0&&offset+nonce==first&&bound>=0&&
  gs2+first<=4294966143&&channel==1152+4*sha256_packed_words(gs2+first)&&
  channel+bound<=4294967295&&end==sha256_packed_words(channel+bound)&&end<=ints_len(s);

// Windowed base64 projection uses the canonical wire alphabet. Complete
// quanta, final padding and unused bits are checked before using salt or
// verifier bytes. Output goes to the requested disjoint state window.
fn scram_decode_quad(s:ints,i:int,input:ints,start:int,n:int,dst:int)->ints =
  scram_status(s)!=1?s:
  let at=start+4*i,a=wire_b64_value(wire_byte(input,at),0),b=wire_b64_value(wire_byte(input,at+1),0),
    c=wire_byte(input,at+2),d=wire_byte(input,at+3),cv=wire_b64_value(c,0),dv=wire_b64_value(d,0),last=4*i+4==n,
    count=c==61&&d==61?1:d==61?2:3 in
  a<0||b<0||(count==1&&(!last||u32_and(b,15)!=0))||
    (count==2&&(cv<0||!last||u32_and(cv,3)!=0))||(count==3&&(cv<0||dv<0))?scram_fail(s,2):
  let one=wire_put(s,dst+3*i,4*a+u32_shr(b,4)),
    two=count<2?one:wire_put(one,dst+3*i+1,16*u32_and(b,15)+u32_shr(cv,2)),
    three=count<3?two:wire_put(two,dst+3*i+2,64*u32_and(cv,3)+dv) in
  ints_set(three,2,3*i+count);
fn scram_decode(s:ints,input:ints,start:int,n:int,dst:int)->ints =
  u32_and(n,3)!=0||start<0||n<0||start+n>4*ints_len(input)?scram_fail(s,2):
  dst<0||dst+3*u32_shr(n,2)>4*ints_len(s)?scram_fail(s,3):
  iterate(scram_decode_quad,u32_shr(n,2),ints_set(s,2,0),input,start,n,dst);
fn scram_b64_len(n:int)->int =
  let q=u32_shr(u32_mul_hi(n,2863311531),1) in 4*(q+(n==3*q?0:1));
fn scram_b64_take(s:ints,c:int)->ints =
  let p=ints_get(s,4,0),a=256*ints_get(s,5,0)+c in
  p<2?ints_set(ints_set(s,4,p+1),5,a):
  ints_set(ints_set(scram_push(scram_push(scram_push(scram_push(s,wire_b64_char(u32_shr(a,18),0)),
    wire_b64_char(u32_and(u32_shr(a,12),63),0)),wire_b64_char(u32_and(u32_shr(a,6),63),0)),wire_b64_char(u32_and(a,63),0)),4,0),5,0);
fn scram_b64_finish(s:ints)->ints =
  let p=ints_get(s,4,0),a=ints_get(s,5,0) in p==0?s:p==1?
    scram_push(scram_push(scram_push(scram_push(s,wire_b64_char(u32_shr(a,2),0)),wire_b64_char(u32_shl(u32_and(a,3),4),0)),61),61):
    scram_push(scram_push(scram_push(scram_push(s,wire_b64_char(u32_shr(a,10),0)),wire_b64_char(u32_and(u32_shr(a,4),63),0)),
      wire_b64_char(u32_shl(u32_and(a,15),2),0)),61);
fn scram_binding_step(s:ints,i:int,gs2:int,channel:int)->ints =
  scram_b64_take(s,wire_byte(s,i<gs2?1152+i:channel+i-gs2));
fn scram_b64_self_step(s:ints,i:int,src:int)->ints=scram_b64_take(s,wire_byte(s,src+i));
fn scram_auth(s:ints,input:ints,base:int,n:int,nonceAt:int,nonceBytes:int,auth:int,gs2:int,first:int,channel:int,bound:int)->ints =
  let firstPart=iterate(scram_self_step,first,scram_out(s,4*auth),1152+gs2),
    serverPart=iterate(scram_input_step,n,scram_push(firstPart,44),input,base),
    beforeBinding=ints_set(ints_set(scram_push(scram_push(scram_push(serverPart,44),99),61),4,0),5,0),
    binding=scram_b64_finish(iterate(scram_binding_step,gs2+bound,beforeBinding,gs2,channel)) in
  iterate(scram_input_step,nonceBytes,scram_push(scram_push(scram_push(binding,44),114),61),input,nonceAt);
fn scram_label_step(s:ints,i:int,server:bool)->ints =
  wire_put(s,1088+i,server?ints_get(ints(83,101,114,118,101,114,32,75,101,121),i,0):
    ints_get(ints(67,108,105,101,110,116,32,75,101,121),i,0));
fn scram_proof_word(s:ints,i:int)->ints=ints_set(s,240+i,u32_xor(sha256_get(s,240+i),sha256_bswap(sha256_get(s,i))));
fn scram_keys(s:ints,auth:int,n:int)->ints =
  let client=iterate(sha256_digest_word,8,sha256_hmac_range(
      sha256_load_key(iterate(scram_label_step,10,s,false),224,32),272,10),240),
    stored=iterate(sha256_digest_word,8,sha256_hash_range(client,240,32),248),
    server=iterate(sha256_digest_word,8,sha256_hmac_range(
      sha256_load_key(iterate(scram_label_step,10,stored,true),224,32),272,10),224),
    signed=iterate(sha256_digest_word,8,sha256_hmac_range(sha256_load_key(server,224,32),auth,n),232),
    signature=sha256_hmac_range(sha256_load_key(signed,248,32),auth,n) in
  iterate(scram_proof_word,8,signature);
fn scram_scrub_word(s:ints,i:int,start:int,n:int)->ints =
  i>=232&&i<240?s:
  let mask=u32_xor(sha256_le_mask(start+n-4*i),sha256_le_mask(start-4*i)) in
  ints_set(s,i,u32_and(sha256_get(s,i),mask));
fn scram_publish(s:ints,start:int,n:int)->ints =
  let clean=iterate(scram_scrub_word,ints_len(s),s,start,n) in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(clean,0,1),1,start),2,n),3,2),256,scram_magic()),257,2);
fn scram_message_publish(s:ints,start:int,n:int)->ints =
  scram_status(s)!=1?s:scram_publish(s,start,n);
fn scram_continue_decoded(s:ints,password:ints,passwordBytes:int,input:ints,base:int,n:int,iterations:int)->ints =
  scram_status(s)!=1?s:
  let gs2=ints_get(s,258,0),first=ints_get(s,259,0),channel=ints_get(s,262,0),bound=ints_get(s,263,0),
    nonceAt=ints_get(s,10,0),nonceBytes=ints_get(s,11,0),saltEncoded=ints_get(s,13,0),saltBytes=ints_get(s,2,0),
    key=ints_get(s,264,0),salt=key+sha256_packed_words(passwordBytes),
    auth=salt+sha256_packed_words(3*u32_shr(saltEncoded,2))+1,
    finalBytes=5+scram_b64_len(gs2+bound)+nonceBytes,authBytes=first+n+2+finalBytes,
    finalStart=4*auth+first+n+2,
    copied=iterate(pbkdf2_copy_input,sha256_packed_words(passwordBytes),s,password,key,passwordBytes),
    transcript=scram_auth(copied,input,base,n,nonceAt,nonceBytes,auth,gs2,first,channel,bound),
    salted=pbkdf2_compute(transcript,key,passwordBytes,salt,saltBytes,iterations,32),
    proof=scram_keys(salted,auth,authBytes),
    tail=ints_set(ints_set(ints_set(scram_out(proof,finalStart),2,finalBytes),4,0),5,0),
    tagged=scram_push(scram_push(scram_push(tail,44),112),61) in
  scram_message_publish(scram_b64_finish(iterate(scram_b64_self_step,32,tagged,960)),finalStart,finalBytes+47);
fn scram_continue_ready(s:ints,password:ints,passwordBytes:int,input:ints,base:int,n:int,iterations:int)->ints =
  let gs2=ints_get(s,258,0),first=ints_get(s,259,0),bound=ints_get(s,263,0),
    nonceBytes=ints_get(s,11,0),saltAt=ints_get(s,12,0),saltEncoded=ints_get(s,13,0),
    key=ints_get(s,264,0),salt=key+sha256_packed_words(passwordBytes),
    auth=salt+sha256_packed_words(3*u32_shr(saltEncoded,2))+1,
    authBytes=first+n+7+scram_b64_len(gs2+bound)+nonceBytes,end=auth+sha256_packed_words(authBytes+47) in
  gs2+bound>4294967295||authBytes>4294967231||4*end>4294967295||end>ints_len(s)?scram_fail(s,3):
  scram_continue_decoded(scram_decode(s,input,saltAt,saltEncoded,4*salt),password,passwordBytes,input,base,n,iterations);
fn scram_continue_parsed(s:ints,password:ints,passwordBytes:int,input:ints,base:int,n:int,maxIterations:int)->ints =
  scram_status(s)!=1?s:
  let nonceAt=ints_get(s,10,0),nonceBytes=ints_get(s,11,0),own=ints_get(s,261,0),
    start=1152+ints_get(s,258,0)+ints_get(s,260,0),
    iterations=iterate(scram_decimal_step,ints_get(s,15,0),0,input,ints_get(s,14,0)) in
  iterations<1?scram_fail(s,2):iterations>maxIterations?scram_fail(s,6):
  nonceBytes<=own||iterate(scram_nonce_step,nonceBytes,1,input,nonceAt)!=1||
    iterate(scram_prefix_step,own,0,s,input,start,nonceAt)!=0?scram_fail(s,5):
  scram_continue_ready(s,password,passwordBytes,input,base,n,iterations);
fn scram_continue_range(s:ints,password:ints,passwordBytes:int,input:ints,base:int,n:int,maxIterations:int)->ints
  ensures ints_len(result)==ints_len(s)
  = !scram_initial_state(s)?scram_fail(s,4):
    !scram_geometry(password,passwordBytes)||!scram_window(input,base,n)||maxIterations<1||maxIterations>4294967295||
    !scram_utf8_range(input,base,n)?scram_fail(s,2):
    scram_continue_parsed(scram_parse_range(s,input,base,n,0),password,passwordBytes,input,base,n,maxIterations);
fn scram_continue(s:ints,password:ints,passwordBytes:int,input:ints,n:int,maxIterations:int)->ints
  ensures ints_len(result)==ints_len(s)
  = scram_continue_range(s,password,passwordBytes,input,0,n,maxIterations);
fn scram_equal_word(diff:int,i:int,s:ints)->int =
  u32_or(diff,u32_xor(sha256_get(s,232+i),sha256_get(s,272+i)));
fn scram_authenticated(s:ints)->ints =
  ints_set(ints_set(iterate(sha256_zero_word,ints_len(s),s,0),0,1),3,3);
fn scram_finish_decoded(s:ints)->ints =
  scram_status(s)!=1?s:ints_get(s,2,0)!=32?scram_fail(s,2):
  iterate(scram_equal_word,8,0,s)!=0?scram_fail(s,8):scram_authenticated(s);
fn scram_finish_parsed(s:ints,input:ints)->ints =
  scram_status(s)!=1?s:ints_get(s,12,0)==101?scram_fail(s,7):
  ints_get(s,11,0)!=44?scram_fail(s,2):
  scram_finish_decoded(scram_decode(s,input,ints_get(s,10,0),44,1088));
fn scram_finish_range(s:ints,input:ints,base:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<288||ints_get(s,256,0)!=scram_magic()||ints_get(s,257,0)!=2?scram_fail(s,4):
    !scram_window(input,base,n)||!scram_utf8_range(input,base,n)?scram_fail(s,2):
    scram_finish_parsed(scram_parse_range(s,input,base,n,1),input);
fn scram_finish(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = scram_finish_range(s,input,0,n);
