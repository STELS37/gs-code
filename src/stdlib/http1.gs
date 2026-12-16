// HTTP/1 request framing over borrowed, little-endian packed bytes.
// The same GS program is consumed by the evaluator and record backends.
// Public words 0..15: status, consumed, headerEnd, bodyBytes, methodStart,
// methodBytes, targetStart, targetBytes, minorVersion, headers, trailers,
// hasContentLength, contentLength, hasTransferEncoding, errorAt, hostFields.
// Words 16..47 are parser scratch. Packed body bytes begin at word 48.
// Status: 1 complete, 2 malformed, 3 incomplete, 4 unsupported coding,
// 5 output capacity, 6 numeric representation. No successful partial body.
fn h1_words(n:int)->int = u32_shr(n,2)+(u32_and(n,3)==0?0:1);
fn h1_get(s:ints,k:int)->int = u32(ints_get(s,k,0));
fn h1_byte(input:ints,i:int)->int =
  u32_and(u32_shr(ints_get(input,u32_shr(i,2),0),8*u32_and(i,3)),255);
fn h1_lower(c:int)->int = c>=65&&c<=90 ? c+32 : c;
fn h1_ows(c:int)->bool = c==32||c==9;
fn h1_token(c:int)->bool =
  c>=48&&c<=57 || c>=65&&c<=90 || c>=97&&c<=122 ||
  c==33||c==35||c==36||c==37||c==38||c==39||c==42||c==43||
  c==45||c==46||c==94||c==95||c==96||c==124||c==126;
fn h1_field_char(c:int)->bool = c==9 || c>=32&&c!=127;
fn h1_hex(c:int)->int =
  c>=48&&c<=57 ? c-48 : c>=65&&c<=70 ? c-55 : c>=97&&c<=102 ? c-87 : -1;
fn h1_zero(s:ints,i:int)->ints = ints_set(s,i,0);
fn h1_payload_zero(s:ints,i:int)->ints = ints_set(s,48+i,0);
fn h1_bad(s:ints,code:int,at:int)->ints =
  ints_set(ints_set(ints_set(s,0,code),1,0),14,at);
fn h1_finish(s:ints,n:int)->ints =
  h1_get(s,0)==1 ? s :
    let r=h1_get(s,0)==0 ? h1_bad(s,3,n) : s in
    ints_set(iterate(h1_payload_zero,ints_len(r)-48,r),3,0);
fn h1_push(s:ints,c:int,at:int)->ints =
  let p=h1_get(s,3),word=48+u32_shr(p,2) in
  word>=ints_len(s) ? h1_bad(s,5,at) :
    ints_set(ints_set(s,word,u32_or(h1_get(s,word),u32_shl(c,8*u32_and(p,3)))),3,p+1);

// Request-line grammar is separate from URI and application routing.
fn h1_request_char(s:ints,i:int,input:ints,a:int)->ints =
  h1_get(s,0)>=2 ? s :
  let c=h1_byte(input,a+i),phase=h1_get(s,22),k=h1_get(s,23) in
  phase==0 ?
    (c==32&&i>0 ? ints_set(ints_set(ints_set(s,5,i),6,a+i+1),22,1) :
      h1_token(c) ? s : h1_bad(s,2,a+i)) :
  phase==1 ?
    (c==32&&a+i>h1_get(s,6) ? ints_set(ints_set(s,7,a+i-h1_get(s,6)),22,2) :
      c>=33&&c<=126 ? s : h1_bad(s,2,a+i)) :
  k>=8 ? h1_bad(s,2,a+i) :
  k==7 ? (c==48||c==49 ? ints_set(ints_set(s,8,c-48),23,8) : h1_bad(s,2,a+i)) :
  c==h1_version_byte(k) ? ints_set(s,23,k+1) : h1_bad(s,2,a+i);
fn h1_request_line_done(s:ints,e:int)->ints =
  h1_get(s,0)>=2 ? s :
  h1_get(s,22)==2&&h1_get(s,23)==8 ? ints_set(ints_set(s,16,1),24,e+2) : h1_bad(s,2,e);
fn h1_request_line(s:ints,input:ints,a:int,e:int)->ints =
  h1_request_line_done(iterate(h1_request_char,e-a,
    ints_set(ints_set(ints_set(s,4,a),22,0),23,0),input,a),e);

// Protocol literals are scalar ASCII selections, with no text allocation.
fn h1_version_byte(k:int)->int = k==0?72:k==1?84:k==2?84:k==3?80:k==4?47:k==5?49:k==6?46:-1;
fn h1_length_byte(k:int)->int = k==0?99:k==1?111:k==2?110:k==3?116:k==4?101:k==5?110:k==6?116:k==7?45:k==8?108:k==9?101:k==10?110:k==11?103:k==12?116:k==13?104:-1;
fn h1_transfer_byte(k:int)->int = k==0?116:k==1?114:k==2?97:k==3?110:k==4?115:k==5?102:k==6?101:k==7?114:k==8?45:k==9?101:k==10?110:k==11?99:k==12?111:k==13?100:k==14?105:k==15?110:k==16?103:-1;
fn h1_host_byte(k:int)->int = k==0?104:k==1?111:k==2?115:k==3?116:-1;
fn h1_chunked_byte(k:int)->int = k==0?99:k==1?104:k==2?117:k==3?110:k==4?107:k==5?101:k==6?100:-1;

// Exact literal matching, not collision-prone header-name hashing.
fn h1_name_mask(mask:int,k:int,c:int)->int =
  (u32_and(mask,1)!=0&&c==h1_length_byte(k)?1:0)+
  (u32_and(mask,2)!=0&&c==h1_transfer_byte(k)?2:0)+
  (u32_and(mask,4)!=0&&c==h1_host_byte(k)?4:0);
fn h1_name_end(mask:int,n:int)->int =
  (n==14?u32_and(mask,1):0)+(n==17?u32_and(mask,2):0)+(n==4?u32_and(mask,4):0);
fn h1_field_scan(s:ints,i:int,input:ints,a:int)->ints =
  h1_get(s,0)>=2 ? s :
  let c=h1_byte(input,a+i) in
  h1_get(s,21)!=0 ? (h1_field_char(c)?s:h1_bad(s,2,a+i)) :
  c==58&&i>0 ? ints_set(ints_set(s,20,h1_name_end(h1_get(s,20),i)),21,a+i+1) :
  h1_token(c) ? ints_set(s,20,h1_name_mask(h1_get(s,20),i,h1_lower(c))) : h1_bad(s,2,a+i);

// Content-Length lists and repeated fields share one checked exact value.
fn h1_cl_accept(s:ints,at:int)->ints =
  h1_get(s,0)>=2 ? s :
  h1_get(s,22)==0 ? h1_bad(s,2,at) :
  h1_get(s,19)!=0&&h1_get(s,12)!=h1_get(s,23) ? h1_bad(s,2,at) :
  ints_set(ints_set(ints_set(s,12,h1_get(s,23)),19,1),11,1);
fn h1_cl_step(s:ints,i:int,input:ints,a:int)->ints =
  h1_get(s,0)>=2 ? s :
  let c=h1_byte(input,a+i),phase=h1_get(s,22),v=h1_get(s,23) in
  c>=48&&c<=57&&phase<2 ?
    (v>429496729||v==429496729&&c>53 ? h1_bad(s,6,a+i) :
      ints_set(ints_set(s,23,10*v+c-48),22,1)) :
  h1_ows(c) ? (phase==1?ints_set(s,22,2):s) :
  c==44&&phase!=0 ? ints_set(ints_set(h1_cl_accept(s,a+i),22,0),23,0) : h1_bad(s,2,a+i);
fn h1_content_length(s:ints,input:ints,a:int,e:int)->ints =
  h1_cl_accept(iterate(h1_cl_step,e-a,ints_set(ints_set(s,22,0),23,0),input,a),e);

// Transfer-coding tokens are combined in wire order. An unknown preceding
// coding is reported explicitly; encoded content is never labelled decoded.
fn h1_te_accept(s:ints)->ints =
  let chunked=h1_get(s,26)==1&&h1_get(s,27)==7 in
  ints_set(ints_set(ints_set(ints_set(s,28,h1_get(s,28)+1),
    29,h1_get(s,29)+(chunked?1:0)),30,chunked?1:0),31,chunked?h1_get(s,31):1);
fn h1_te_reset(s:ints)->ints = ints_set(ints_set(ints_set(s,22,0),26,1),27,0);
fn h1_te_step(s:ints,i:int,input:ints,a:int)->ints =
  h1_get(s,0)>=2 ? s :
  let c=h1_byte(input,a+i),phase=h1_get(s,22),k=h1_get(s,27) in
  h1_token(c)&&phase<2 ?
    ints_set(ints_set(ints_set(s,22,1),26,
      h1_get(s,26)==1&&h1_lower(c)==h1_chunked_byte(k)?1:0),27,k+1) :
  h1_ows(c) ? (phase==1?ints_set(h1_te_accept(s),22,2):s) :
  c==44 ? h1_te_reset(phase==1?h1_te_accept(s):s) :
  c==59&&phase!=0 ? h1_bad(s,h1_get(s,26)==1&&k==7?2:4,a+i) : h1_bad(s,2,a+i);
fn h1_te_done(s:ints)->ints = h1_get(s,0)>=2?s:h1_get(s,22)==1?h1_te_accept(s):s;
fn h1_transfer_encoding(s:ints,input:ints,a:int,e:int)->ints =
  h1_te_done(iterate(h1_te_step,e-a,h1_te_reset(ints_set(s,13,1)),input,a));

fn h1_field_done(s:ints,input:ints,a:int,e:int,trailer:bool)->ints =
  h1_get(s,0)>=2 ? s :
  h1_get(s,21)==0 ? h1_bad(s,2,e) :
  let mask=h1_get(s,20),value=h1_get(s,21) in
  trailer ? (mask!=0 ? h1_bad(s,2,a) : ints_set(s,10,h1_get(s,10)+1)) :
  h1_field_apply(ints_set(s,9,h1_get(s,9)+1),input,a,value,e,mask);
fn h1_field_apply(s:ints,input:ints,a:int,value:int,e:int,mask:int)->ints =
  mask==1 ? h1_content_length(s,input,value,e) :
  mask==2 ? h1_transfer_encoding(s,input,value,e) :
  mask==4 ? (h1_get(s,15)!=0?h1_bad(s,2,a):ints_set(s,15,1)) : s;
fn h1_field(s:ints,input:ints,a:int,e:int,trailer:bool)->ints =
  h1_field_done(iterate(h1_field_scan,e-a,ints_set(ints_set(s,20,7),21,0),input,a),input,a,e,trailer);
fn h1_head_end(s:ints,at:int)->ints =
  h1_get(s,8)==1&&h1_get(s,15)!=1 ? h1_bad(s,2,at) :
  h1_get(s,11)!=0&&h1_get(s,13)!=0 ? h1_bad(s,2,at) :
  h1_get(s,13)!=0&&(h1_get(s,8)==0||h1_get(s,29)!=1||h1_get(s,30)!=1) ? h1_bad(s,2,at) :
  h1_get(s,31)!=0 ? h1_bad(s,4,at) :
  ints_set(ints_set(ints_set(s,0,1),1,at),2,at);
fn h1_head_line(s:ints,input:ints,a:int,e:int,next:int)->ints =
  h1_get(s,16)==0 ? (a==e?s:h1_request_line(s,input,a,e)) :
  a==e ? h1_head_end(s,next) : h1_field(s,input,a,e,false);
fn h1_head_step(s:ints,i:int,input:ints)->ints =
  h1_get(s,0)!=0 ? s :
  let c=h1_byte(input,i) in
  h1_get(s,18)!=0 ?
    (c==10 ? ints_set(ints_set(h1_head_line(s,input,h1_get(s,17),i-1,i+1),17,i+1),18,0) : h1_bad(s,2,i)) :
  c==13 ? ints_set(s,18,1) : c==10 ? h1_bad(s,2,i) : s;
fn h1_head_finish(s:ints,n:int)->ints = h1_get(s,0)==0?h1_bad(s,3,n):s;
fn http1_head(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_head(s,input,n);
fn h1_head(s:ints,input:ints,n:int)->ints =
  h1_head_finish(iterate(h1_head_step,n,iterate(h1_zero,ints_len(s),s),input),n);

// The chunk grammar also validates ignored extension names/values. A quoted
// CR or LF cannot become an alternative chunk boundary. Trailer fields never
// participate in the already established request framing or routing.
fn h1_chunk_size(s:ints,c:int,at:int)->ints =
  let digit=h1_hex(c),v=h1_get(s,33),seen=h1_get(s,34) in
  digit>=0 ? (v>268435455?h1_bad(s,6,at):ints_set(ints_set(s,33,16*v+digit),34,1)) :
  seen==0 ? h1_bad(s,2,at) :
  c==13 ? ints_set(s,32,11) : c==59 ? ints_set(s,32,2) :
  h1_ows(c) ? ints_set(s,32,1) : h1_bad(s,2,at);
fn h1_chunk_extension(s:ints,c:int,at:int)->ints =
  let phase=h1_get(s,32) in
  phase==1 ? (h1_ows(c)?s:c==59?ints_set(s,32,2):h1_bad(s,2,at)) :
  phase==2 ? (h1_ows(c)?s:h1_token(c)?ints_set(s,32,3):h1_bad(s,2,at)) :
  phase==3 ? (h1_token(c)?s:c==61?ints_set(s,32,5):h1_ows(c)?ints_set(s,32,4):
    c==59?ints_set(s,32,2):c==13?ints_set(s,32,11):h1_bad(s,2,at)) :
  phase==4 ? (h1_ows(c)?s:c==61?ints_set(s,32,5):c==59?ints_set(s,32,2):h1_bad(s,2,at)) :
  phase==5 ? (h1_ows(c)?s:h1_token(c)?ints_set(s,32,6):c==34?ints_set(s,32,8):h1_bad(s,2,at)) :
  phase==6 ? (h1_token(c)?s:h1_ows(c)?ints_set(s,32,7):c==59?ints_set(s,32,2):
    c==13?ints_set(s,32,11):h1_bad(s,2,at)) :
  phase==7 ? (h1_ows(c)?s:c==59?ints_set(s,32,2):h1_bad(s,2,at)) :
  phase==8 ? (c==34?ints_set(s,32,10):c==92?ints_set(s,32,9):
    h1_field_char(c)?s:h1_bad(s,2,at)) :
  phase==9 ? (h1_field_char(c)?ints_set(s,32,8):h1_bad(s,2,at)) :
  phase==10 ? (h1_ows(c)?ints_set(s,32,7):c==59?ints_set(s,32,2):
    c==13?ints_set(s,32,11):h1_bad(s,2,at)) : h1_bad(s,2,at);
fn h1_trailer_line(s:ints,input:ints,a:int,e:int,next:int)->ints =
  a==e ? ints_set(ints_set(ints_set(s,0,1),1,next),32,16) : h1_field(s,input,a,e,true);
fn h1_trailer_step(s:ints,c:int,at:int,input:ints)->ints =
  h1_get(s,18)!=0 ?
    (c==10?ints_set(ints_set(h1_trailer_line(s,input,h1_get(s,17),at-1,at+1),17,at+1),18,0):h1_bad(s,2,at)) :
  c==13 ? ints_set(s,18,1) : c==10 ? h1_bad(s,2,at) : s;
fn h1_chunk_step(s:ints,i:int,input:ints)->ints =
  h1_get(s,0)!=0 ? s :
  let at=h1_get(s,2)+i,c=h1_byte(input,at),phase=h1_get(s,32),remaining=h1_get(s,33) in
  phase==0 ? h1_chunk_size(s,c,at) :
  phase<=10 ? h1_chunk_extension(s,c,at) :
  phase==11 ? (c!=10?h1_bad(s,2,at):remaining==0?
    ints_set(ints_set(ints_set(s,32,15),17,at+1),18,0):ints_set(s,32,12)) :
  phase==12 ? ints_set(ints_set(h1_push(s,c,at),33,remaining-1),32,remaining==1?13:12) :
  phase==13 ? (c==13?ints_set(s,32,14):h1_bad(s,2,at)) :
  phase==14 ? (c==10?ints_set(ints_set(ints_set(ints_set(s,32,0),33,0),34,0),36,h1_get(s,36)+1):h1_bad(s,2,at)) :
  phase==15 ? h1_trailer_step(s,c,at,input) : h1_bad(s,2,at);
fn h1_chunks(s:ints,input:ints,n:int)->ints =
  h1_finish(iterate(h1_chunk_step,n-h1_get(s,2),ints_set(ints_set(ints_set(ints_set(s,0,0),32,0),33,0),34,0),input),n);
fn h1_copy_body(s:ints,i:int,input:ints,a:int)->ints =
  h1_get(s,0)>=2?s:h1_push(s,h1_byte(input,a+i),a+i);
fn h1_body(s:ints,input:ints,n:int)->ints =
  h1_get(s,0)!=1 ? s :
  h1_get(s,13)!=0 ? h1_chunks(s,input,n) :
  let a=h1_get(s,2),count=h1_get(s,12) in
  count>n-a ? h1_bad(s,3,n) :
  h1_words(count)>ints_len(s)-48 ? h1_bad(s,5,a) :
  ints_set(iterate(h1_copy_body,count,s,input,a),1,a+count);
fn http1_request(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_finish(h1_body(h1_head(s,input,n),input,n),n);
fn http1_chunk_decode(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_chunks(iterate(h1_zero,ints_len(s),s),input,n);

// Header lookup borrows the original value span. All framing is validated
// before a result is selected. Occurrence is zero-based; repeated fields
// remain separate. Words 40..43: matches, value offset, bytes, found.
fn h1_key_step(valid:bool,i:int,key:ints)->bool = valid&&h1_token(h1_byte(key,i));
fn h1_find_scan(s:ints,i:int,input:ints,key:ints,keyBytes:int,a:int)->ints =
  let c=h1_byte(input,a+i) in
  h1_get(s,21)==0 ?
    (c==58 ? ints_set(ints_set(ints_set(ints_set(s,21,a+i+1),44,a+i+1),45,a+i+1),
      20,h1_get(s,20)==1&&i==keyBytes?1:0) :
      ints_set(s,20,h1_get(s,20)==1&&i<keyBytes&&h1_lower(c)==h1_lower(h1_byte(key,i))?1:0)) :
  h1_ows(c)?s:
    ints_set(ints_set(ints_set(s,44,h1_get(s,46)==0?a+i:h1_get(s,44)),45,a+i+1),46,1);
fn h1_find_done(s:ints,occurrence:int)->ints =
  h1_get(s,20)==0 ? s :
  h1_get(s,40)==occurrence ?
    ints_set(ints_set(ints_set(ints_set(s,41,h1_get(s,44)),42,h1_get(s,45)-h1_get(s,44)),43,1),40,h1_get(s,40)+1) :
    ints_set(s,40,h1_get(s,40)+1);
fn h1_find_line(s:ints,input:ints,key:ints,keyBytes:int,a:int,e:int,occurrence:int)->ints =
  a==e?s:h1_find_done(iterate(h1_find_scan,e-a,
    ints_set(ints_set(ints_set(ints_set(ints_set(s,20,1),21,0),44,0),45,0),46,0),input,key,keyBytes,a),occurrence);
fn h1_find_step(s:ints,i:int,input:ints,key:ints,keyBytes:int,occurrence:int)->ints =
  let at=h1_get(s,24)+i in
  h1_byte(input,at)!=10?s:
    ints_set(h1_find_line(s,input,key,keyBytes,h1_get(s,17),at-1,occurrence),17,at+1);
fn h1_find(s:ints,input:ints,key:ints,keyBytes:int,occurrence:int)->ints =
  h1_get(s,0)!=1?s:
    iterate(h1_find_step,h1_get(s,2)-h1_get(s,24),ints_set(s,17,h1_get(s,24)),input,key,keyBytes,occurrence);
fn http1_header(s:ints,input:ints,key:ints,n:int,keyBytes:int,occurrence:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  requires 0<=keyBytes<=4294967295
  requires keyBytes<=4*ints_len(key)
  requires 0<=occurrence<=4294967295
  ensures ints_len(result)==ints_len(s)
  = keyBytes==0||!iterate(h1_key_step,keyBytes,true,key) ? h1_bad(iterate(h1_zero,ints_len(s),s),2,0) :
    h1_find(h1_head(s,input,n),input,key,keyBytes,occurrence);

// A content-length response encoder. Caller fields are complete CRLF
// lines, with framing generated from the exact body length in this GS
// function. A successful compact output span is (status=1,start=192,len).
fn h1_response_prefix(k:int)->int = k==0?72:k==1?84:k==2?84:k==3?80:k==4?47:k==5?49:k==6?46:k==7?49:32;
fn h1_response_length(k:int)->int = k==0?67:k==1?111:k==2?110:k==3?116:k==4?101:k==5?110:k==6?116:k==7?45:k==8?76:k==9?101:k==10?110:k==11?103:k==12?116:k==13?104:k==14?58:32;
fn h1_power10(i:int)->int = i==0?1000000000:i==1?100000000:i==2?10000000:i==3?1000000:i==4?100000:i==5?10000:i==6?1000:i==7?100:i==8?10:1;
fn h1_digit(n:int,p:int)->int = n>=9*p?9:n>=8*p?8:n>=7*p?7:n>=6*p?6:n>=5*p?5:n>=4*p?4:n>=3*p?3:n>=2*p?2:n>=p?1:0;
fn h1_digits(n:int)->int = n>=1000000000?10:n>=100000000?9:n>=10000000?8:n>=1000000?7:n>=100000?6:n>=10000?5:n>=1000?4:n>=100?3:n>=10?2:1;
fn h1_emit_decimal_step(s:ints,i:int)->ints =
  let p=h1_power10(i),n=h1_get(s,35),d=h1_digit(n,p) in
  d!=0||h1_get(s,34)!=0||i==9 ?
    ints_set(ints_set(h1_push(s,48+d,0),35,n-d*p),34,1) : s;
fn h1_emit_decimal(s:ints,n:int)->ints =
  iterate(h1_emit_decimal_step,10,ints_set(ints_set(s,35,n),34,0));
fn h1_emit_crlf(s:ints)->ints = h1_push(h1_push(s,13,0),10,0);
fn h1_emit_prefix(s:ints,i:int)->ints = h1_push(s,h1_response_prefix(i),0);
fn h1_emit_length(s:ints,i:int)->ints = h1_push(s,h1_response_length(i),0);
fn h1_response_field_done(s:ints,a:int,e:int)->ints =
  h1_get(s,0)>=2?s:
  h1_get(s,21)==0||u32_and(h1_get(s,20),3)!=0?h1_bad(s,2,a):ints_set(s,9,h1_get(s,9)+1);
fn h1_response_field(s:ints,input:ints,a:int,e:int)->ints =
  a==e?h1_bad(s,2,a):
  h1_response_field_done(iterate(h1_field_scan,e-a,ints_set(ints_set(s,20,7),21,0),input,a),a,e);
fn h1_response_field_step(s:ints,i:int,input:ints)->ints =
  h1_get(s,0)>=2?s:
  let c=h1_byte(input,i) in
  h1_get(s,18)!=0 ?
    (c==10?ints_set(ints_set(h1_response_field(s,input,h1_get(s,17),i-1),17,i+1),18,0):h1_bad(s,2,i)) :
  c==13?ints_set(s,18,1):c==10?h1_bad(s,2,i):s;
fn h1_response_fields_done(s:ints,n:int)->ints =
  h1_get(s,0)>=2?s:h1_get(s,17)!=n||h1_get(s,18)!=0?h1_bad(s,2,n):ints_set(s,0,1);
fn h1_response_fields(s:ints,input:ints,n:int)->ints =
  h1_response_fields_done(iterate(h1_response_field_step,n,iterate(h1_zero,ints_len(s),s),input),n);
fn h1_response_status(s:ints,status:int)->ints =
  let a=h1_digit(status,100),b=h1_digit(status-a*100,10),c=status-a*100-b*10 in
    h1_emit_crlf(h1_push(h1_push(h1_push(h1_push(iterate(h1_emit_prefix,9,s),48+a,0),48+b,0),48+c,0),32,0));
fn h1_response_headers(s:ints,headers:ints,headerBytes:int,n:int,omitLength:bool)->ints =
  h1_emit_crlf(iterate(h1_copy_body,headerBytes,
    omitLength?s:h1_emit_crlf(h1_emit_decimal(iterate(h1_emit_length,16,s),n)),headers,0));
fn h1_response_body(s:ints,body:ints,n:int,suppress:bool)->ints =
  ints_set(iterate(h1_copy_body,suppress?0:n,ints_set(s,2,h1_get(s,3)),body,0),1,192);
fn h1_response_build(s:ints,body:ints,headers:ints,n:int,headerBytes:int,status:int,head:bool,connect:bool)->ints =
  h1_get(s,0)!=1?s:
  let omit=status<200||status==204||connect&&status>=200&&status<300,
    suppress=omit||head||status==304,
    total=17+headerBytes+(omit?0:18+h1_digits(n))+(suppress?0:n) in
  (omit||status==205)&&n!=0?h1_bad(s,2,0):
  total>4294967295?h1_bad(s,6,0):
  h1_words(total)>ints_len(s)-48?h1_bad(s,5,0):
  h1_response_body(h1_response_headers(h1_response_status(ints_set(s,12,n),status),headers,headerBytes,n,omit),body,n,suppress);
fn http1_response(s:ints,body:ints,headers:ints,n:int,headerBytes:int,status:int,head:bool,connect:bool)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires head||status==304||n<=4*ints_len(body)
  requires 0<=headerBytes<=4294967295
  requires headerBytes<=4*ints_len(headers)
  requires 100<=status<=599
  ensures ints_len(result)==ints_len(s)
  = h1_finish(h1_response_build(h1_response_fields(s,headers,headerBytes),body,headers,n,headerBytes,status,head,connect),headerBytes);
