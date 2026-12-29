// GS-owned RFC 1951 DEFLATE, RFC 1950 zlib and RFC 1952 gzip.
// Packed little-endian u32 input; caller-owned arena, 2048 workspace words.
// Header: status, output byte start, byte count, input byte cursor, bit cursor,
// phase, last value, decode code/first/index/done, HLIT/HDIST/HCLEN,
// length cursor/previous, match length/distance, Adler-32, internal CRC-32,
// member output start, window, consumed input, members, BFINAL, flags,
// writer bits/count, table balance, table total, encoder cursor, gzip header start.
// Status 1 complete, 2 malformed, 3 capacity, 4 geometry, 5 truncated,
// 6 preset dictionary required. Failure publishes an empty output span.
// Formats: 0 raw DEFLATE, 1 zlib, 2 gzip (concatenated members).
/// Compression: compression workspace over zero arguments returning int.
fn compression_workspace()->int ensures result==2048 = 2048;
/// Compression: df byte over (b, i) returning int.
fn df_byte(b:ints,i:int)->int =
  u32_and(u32_shr(ints_get(b,u32_shr(i,2),0),8*u32_and(i,3)),255);
/// Compression: df put over (s, i, c) returning ints.
fn df_put(s:ints,i:int,c:int)->ints =
  let word=u32_shr(i,2) in let shift=8*u32_and(i,3) in
  ints_set(s,word,u32_or(u32_and(ints_get(s,word,0),u32_xor(u32_shl(255,shift),4294967295)),u32_shl(c,shift)));
/// Compression: df put word over (s, p, value) returning ints.
fn df_put_word(s:ints,p:int,value:int)->ints =
  let word=u32_shr(p,2) in let shift=8*u32_and(p,3) in
  shift==0 ? ints_set(s,word,value) :
  let mask=u32_shl(1,shift)-1 in
  let low=u32_or(u32_and(ints_get(s,word,0),mask),u32_shl(value,shift)) in
  let high=u32_or(u32_and(ints_get(s,word+1,0),u32_xor(mask,4294967295)),u32_shr(value,32-shift)) in
  ints_set(ints_set(s,word,low),word+1,high);
/// Compression: df push word over (s, value) returning ints.
fn df_push_word(s:ints,value:int)->ints =
  df_status(s)!=1 ? s : let count=df_count(s) in
  df_capacity(s)-count<4 ? df_fail(s,3) : ints_set(df_put_word(s,8192+count,value),2,count+4);
/// Compression: df status over (s) returning int.
fn df_status(s:ints)->int = ints_get(s,0,3);
/// Compression: df count over (s) returning int.
fn df_count(s:ints)->int = ints_get(s,2,0);
/// Compression: df fail over (s, status) returning ints.
fn df_fail(s:ints,status:int)->ints = ints_set(ints_set(s,0,status),2,0);
/// Compression: df zero over (s, i, start) returning ints.
fn df_zero(s:ints,i:int,start:int)->ints = ints_set(s,start+i,0);
// The output bound may reserve a disjoint tail for an owned input span.
// This is used by PNG; normal codec calls expose all remaining arena bytes.
/// Compression: df capacity over (s) returning int.
fn df_capacity(s:ints)->int = ints_get(s,2047,0);
/// Compression: df init over (s) returning ints.
fn df_init(s:ints)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(df_zero,32,s,0),0,1),1,8192),18,1),19,4294967295),21,32768),2046,0),2047,4*ints_len(s)-8192);
/// Compression: df init format over (s, format) returning ints.
fn df_init_format(s:ints,format:int)->ints = ints_set(df_init(s),2046,format);
/// Compression: df crc span over 5 parameters returning int.
fn df_crc_span(s:ints,b:ints,start:int,n:int,previous:int)->int = compression_crc32(b,start,n,previous);
/// Compression: df geometry over (s, b, n, format) returning bool.
fn df_geometry(s:ints,b:ints,n:int,format:int)->bool =
  ints_len(s)>=2048 && n>=0 && n<=4294967295 && n<=4*ints_len(b) && format>=0 && format<=2;
/// Compression: df push over (s, c) returning ints.
fn df_push(s:ints,c:int)->ints =
  df_status(s)!=1 ? s :
  let count=df_count(s) in count>=df_capacity(s) ? df_fail(s,3) :
  ints_set(df_put(s,8192+count,c),2,count+1);
// Reflected CRC-32 polynomial 0xedb88320. Source-owned constant data is
// projected as immutable machine words, eliminating runtime table builds.
/// Compression: df crc table over (i) returning int.
fn df_crc_table(i:int)->int = ints_get(ints(
  0,1996959894,3993919788,2567524794,124634137,1886057615,3915621685,2657392035,
  249268274,2044508324,3772115230,2547177864,162941995,2125561021,3887607047,2428444049,
  498536548,1789927666,4089016648,2227061214,450548861,1843258603,4107580753,2211677639,
  325883990,1684777152,4251122042,2321926636,335633487,1661365465,4195302755,2366115317,
  997073096,1281953886,3579855332,2724688242,1006888145,1258607687,3524101629,2768942443,
  901097722,1119000684,3686517206,2898065728,853044451,1172266101,3705015759,2882616665,
  651767980,1373503546,3369554304,3218104598,565507253,1454621731,3485111705,3099436303,
  671266974,1594198024,3322730930,2970347812,795835527,1483230225,3244367275,3060149565,
  1994146192,31158534,2563907772,4023717930,1907459465,112637215,2680153253,3904427059,
  2013776290,251722036,2517215374,3775830040,2137656763,141376813,2439277719,3865271297,
  1802195444,476864866,2238001368,4066508878,1812370925,453092731,2181625025,4111451223,
  1706088902,314042704,2344532202,4240017532,1658658271,366619977,2362670323,4224994405,
  1303535960,984961486,2747007092,3569037538,1256170817,1037604311,2765210733,3554079995,
  1131014506,879679996,2909243462,3663771856,1141124467,855842277,2852801631,3708648649,
  1342533948,654459306,3188396048,3373015174,1466479909,544179635,3110523913,3462522015,
  1591671054,702138776,2966460450,3352799412,1504918807,783551873,3082640443,3233442989,
  3988292384,2596254646,62317068,1957810842,3939845945,2647816111,81470997,1943803523,
  3814918930,2489596804,225274430,2053790376,3826175755,2466906013,167816743,2097651377,
  4027552580,2265490386,503444072,1762050814,4150417245,2154129355,426522225,1852507879,
  4275313526,2312317920,282753626,1742555852,4189708143,2394877945,397917763,1622183637,
  3604390888,2714866558,953729732,1340076626,3518719985,2797360999,1068828381,1219638859,
  3624741850,2936675148,906185462,1090812512,3747672003,2825379669,829329135,1181335161,
  3412177804,3160834842,628085408,1382605366,3423369109,3138078467,570562233,1426400815,
  3317316542,2998733608,733239954,1555261956,3268935591,3050360625,752459403,1541320221,
  2607071920,3965973030,1969922972,40735498,2617837225,3943577151,1913087877,83908371,
  2512341634,3803740692,2075208622,213261112,2463272603,3855990285,2094854071,198958881,
  2262029012,4057260610,1759359992,534414190,2176718541,4139329115,1873836001,414664567,
  2282248934,4279200368,1711684554,285281116,2405801727,4167216745,1634467795,376229701,
  2685067896,3608007406,1308918612,956543938,2808555105,3495958263,1231636301,1047427035,
  2932959818,3654703836,1088359270,936918000,2847714899,3736837829,1202900863,817233897,
  3183342108,3401237130,1404277552,615818150,3134207493,3453421203,1423857449,601450431,
  3009837614,3294710456,1567103746,711928724,3020668471,3272380065,1510334235,755167117),i,0);
/// Compression: df crc byte over (crc, c) returning int.
fn df_crc_byte(crc:int,c:int)->int =
  u32_xor(u32_shr(crc,8),df_crc_table(u32_and(u32_xor(crc,c),255)));
/// Compression: df crc step over (crc, i, b, start) returning int.
fn df_crc_step(crc:int,i:int,b:ints,start:int)->int = df_crc_byte(crc,df_byte(b,start+i));
/// Compression: compression crc32 over (b, start, n, previous) returning int.
fn compression_crc32(b:ints,start:int,n:int,previous:int)->int =
  u32_xor(iterate(df_crc_step,n,u32_xor(previous,4294967295),b,start),4294967295);
/// Compression: df adler byte over (a, c) returning int.
fn df_adler_byte(a:int,c:int)->int =
  let low=u32_and(a,65535)+c in let s1=low>=65521 ? low-65521 : low in
  let high=u32_shr(a,16)+s1 in let s2=high>=65521 ? high-65521 : high in
  65536*s2+s1;
/// Compression: df adler step over (a, i, b, start) returning int.
fn df_adler_step(a:int,i:int,b:ints,start:int)->int = df_adler_byte(a,df_byte(b,start+i));
/// Compression: df adler mod over (v) returning int.
fn df_adler_mod(v:int)->int =
  let a=v>=262084?v-262084:v in let b=a>=131042?a-131042:a in b>=65521?b-65521:b;
/// Compression: df adler word over (a, i, b, start) returning int.
fn df_adler_word(a:int,i:int,b:ints,start:int)->int =
  let word=df_word_at(b,start+4*i) in
  let b0=u32_and(word,255) in let b1=u32_and(u32_shr(word,8),255) in
  let b2=u32_and(u32_shr(word,16),255) in let b3=u32_shr(word,24) in
  let low=u32_and(a,65535) in let s1=low+b0+b1+b2+b3 in
  let s2=u32_shr(a,16)+4*low+4*b0+3*b1+2*b2+b3 in
  65536*df_adler_mod(s2)+(s1>=65521?s1-65521:s1);
/// Compression: compression adler32 over (b, start, n, previous) returning int.
fn compression_adler32(b:ints,start:int,n:int,previous:int)->int =
  let count=u32_shr(n,2) in
  iterate(df_adler_step,u32_and(n,3),iterate(df_adler_word,count,previous,b,start),b,start+4*count);
/// Compression: df output over (s, c) returning ints.
fn df_output(s:ints,c:int)->ints =
  df_status(s)!=1 ? s :
  let format=ints_get(s,2046,0) in
  let a=format==1 ? df_adler_byte(ints_get(s,18,1),c) : ints_get(s,18,1) in
  let crc=format==2 ? df_crc_byte(ints_get(s,19,4294967295),c) : ints_get(s,19,4294967295) in
  ints_set(ints_set(df_push(s,c),18,a),19,crc);
/// Compression: df le16 over (b, p) returning int.
fn df_le16(b:ints,p:int)->int = df_byte(b,p)+256*df_byte(b,p+1);
/// Compression: df le32 over (b, p) returning int.
fn df_le32(b:ints,p:int)->int = df_le16(b,p)+65536*df_le16(b,p+2);
/// Compression: df be32 over (b, p) returning int.
fn df_be32(b:ints,p:int)->int = 16777216*df_byte(b,p)+65536*df_byte(b,p+1)+256*df_byte(b,p+2)+df_byte(b,p+3);
/// Compression: df align over (s) returning ints.
fn df_align(s:ints)->ints = ints_set(ints_set(s,3,ints_get(s,3,0)+(ints_get(s,4,0)>0?1:0)),4,0);
// Every read checks the exact logical byte extent, never padded storage.
/// Compression: df read over (s, b, n, k) returning ints.
fn df_read(s:ints,b:ints,n:int,k:int)->ints =
  df_status(s)!=1 ? s :
  let p=ints_get(s,3,0) in let bit=ints_get(s,4,0) in
  k>8*(n-p)-bit ? df_fail(s,5) :
  let bits=df_byte(b,p)+256*df_byte(b,p+1)+65536*df_byte(b,p+2) in
  let value=u32_and(u32_shr(bits,bit),u32_shl(1,k)-1) in
  ints_set(ints_set(ints_set(s,6,value),3,p+u32_shr(bit+k,3)),4,u32_and(bit+k,7));
/// Compression: df table count over (s, i, start, count) returning ints.
fn df_table_count(s:ints,i:int,start:int,count:int)->ints =
  let length=ints_get(s,start+i,0) in ints_set(s,count+length,ints_get(s,count+length,0)+1);
/// Compression: df table balance over (s, i, count) returning ints.
fn df_table_balance(s:ints,i:int,count:int)->ints =
  df_status(s)!=1 ? s :
  let left=2*ints_get(s,28,0)-ints_get(s,count+i+1,0) in
  left<0 ? df_fail(s,2) : ints_set(s,28,left);
/// Compression: df table offset over (s, i, count) returning ints.
fn df_table_offset(s:ints,i:int,count:int)->ints =
  let total=ints_get(s,29,0) in
  ints_set(ints_set(s,448+i+1,total),29,total+ints_get(s,count+i+1,0));
/// Compression: df table symbol over (s, i, start, symbols) returning ints.
fn df_table_symbol(s:ints,i:int,start:int,symbols:int)->ints =
  let length=ints_get(s,start+i,0) in length==0 ? s :
  let offset=ints_get(s,448+length,0) in
  ints_set(ints_set(s,symbols+offset,i),448+length,offset+1);
// Canonical Huffman counts and sorted symbols. Oversubscription is rejected;
// literal/distance trees permit the RFC single one-bit code, and an empty
// distance alphabet is valid until a length token actually needs it.
/// Compression: df table balanced over 6 parameters returning ints.
fn df_table_balanced(s:ints,start:int,num:int,count:int,symbols:int,kind:int)->ints =
  df_status(s)!=1 ? s :
  let used=num-ints_get(s,count,0) in
  ints_get(s,28,0)!=0 && !(kind!=0 && used==1 && ints_get(s,count+1,0)==1) && !(kind==2 && used==0) ? df_fail(s,2) :
  iterate(df_table_symbol,num,iterate(df_table_offset,15,ints_set(s,29,0),count),start,symbols);
/// Compression: df table over 6 parameters returning ints.
fn df_table(s:ints,start:int,num:int,count:int,symbols:int,kind:int)->ints =
  df_status(s)!=1 ? s :
  df_table_balanced(iterate(df_table_balance,15,
    ints_set(iterate(df_table_count,num,iterate(df_zero,16,s,count),start,count),28,1),count),
    start,num,count,symbols,kind);
/// Compression: df decode bit over (s, i, count, symbols) returning ints.
fn df_decode_bit(s:ints,i:int,count:int,symbols:int)->ints =
  df_status(s)!=1 ? s :
  let code=2*ints_get(s,7,0)+ints_get(s,6,0) in
  let first=ints_get(s,8,0) in let index=ints_get(s,9,0) in
  let c=ints_get(s,count+i+1,0) in
  code>=first && code<first+c ?
    ints_set(ints_set(s,6,ints_get(s,symbols+index+code-first,0)),10,1) :
    ints_set(ints_set(ints_set(s,7,code),8,2*(first+c)),9,index+c);
/// Compression: df decode step over 6 parameters returning ints.
fn df_decode_step(s:ints,i:int,b:ints,n:int,count:int,symbols:int)->ints =
  df_status(s)!=1 || ints_get(s,10,0)!=0 ? s : df_decode_bit(df_read(s,b,n,1),i,count,symbols);
/// Compression: df decode done over (s) returning ints.
fn df_decode_done(s:ints)->ints = df_status(s)!=1 || ints_get(s,10,0)!=0 ? s : df_fail(s,2);
/// Compression: df decode over 5 parameters returning ints.
fn df_decode(s:ints,b:ints,n:int,count:int,symbols:int)->ints =
  df_status(s)!=1 ? s :
  df_decode_done(iterate(df_decode_step,15,ints_set(ints_set(ints_set(ints_set(s,7,0),8,0),9,0),10,0),b,n,count,symbols));
/// Compression: df fixed length over (s, i) returning ints.
fn df_fixed_length(s:ints,i:int)->ints =
  ints_set(s,32+i,i<144?8:i<256?9:i<280?7:i<288?8:5);
/// Compression: df fixed over (s) returning ints.
fn df_fixed(s:ints)->ints =
  let lengths=iterate(df_fixed_length,320,s) in
  df_table(df_table(lengths,32,288,384,512,1),320,32,416,800,2);
/// Compression: df order over (i) returning int.
fn df_order(i:int)->int = ints_get(ints(16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15),i,0);
/// Compression: df code length over (s, i, b, n) returning ints.
fn df_code_length(s:ints,i:int,b:ints,n:int)->ints =
  df_status(s)!=1 ? s : let next=df_read(s,b,n,3) in
  ints_set(next,32+df_order(i),ints_get(next,6,0));
/// Compression: df repeat length over (s, i, start, value) returning ints.
fn df_repeat_length(s:ints,i:int,start:int,value:int)->ints = ints_set(s,32+start+i,value);
/// Compression: df dynamic repeated over (s, symbol, total) returning ints.
fn df_dynamic_repeated(s:ints,symbol:int,total:int)->ints =
  df_status(s)!=1 ? s :
  let index=ints_get(s,14,0) in let count=ints_get(s,6,0)+(symbol==18?11:3) in
  let value=symbol==16?ints_get(s,15,0):0 in
  index+count>total ? df_fail(s,2) :
  ints_set(ints_set(iterate(df_repeat_length,count,s,index,value),14,index+count),15,value);
/// Compression: df dynamic repeat over 5 parameters returning ints.
fn df_dynamic_repeat(s:ints,b:ints,n:int,symbol:int,total:int)->ints =
  symbol==16 && ints_get(s,14,0)==0 ? df_fail(s,2) :
  df_dynamic_repeated(df_read(s,b,n,symbol==16?2:symbol==17?3:7),symbol,total);
/// Compression: df dynamic symbol over (s, b, n, total) returning ints.
fn df_dynamic_symbol(s:ints,b:ints,n:int,total:int)->ints =
  df_status(s)!=1 ? s :
  let symbol=ints_get(s,6,0) in let index=ints_get(s,14,0) in
  symbol<=15 ? ints_set(ints_set(ints_set(s,32+index,symbol),14,index+1),15,symbol) :
    df_dynamic_repeat(s,b,n,symbol,total);
/// Compression: df dynamic length over 5 parameters returning ints.
fn df_dynamic_length(s:ints,i:int,b:ints,n:int,total:int)->ints =
  df_status(s)!=1 || ints_get(s,14,0)>=total ? s : df_dynamic_symbol(df_decode(s,b,n,352,480),b,n,total);
/// Compression: df dynamic tables over (s, lit, dist) returning ints.
fn df_dynamic_tables(s:ints,lit:int,dist:int)->ints =
  df_status(s)!=1 ? s : ints_get(s,288,0)==0 ? df_fail(s,2) :
  df_table(df_table(s,32,lit,384,512,1),32+lit,dist,416,800,2);
/// Compression: df dynamic lengths over (s, b, n) returning ints.
fn df_dynamic_lengths(s:ints,b:ints,n:int)->ints =
  df_status(s)!=1 ? s :
  let lit=ints_get(s,11,0) in let dist=ints_get(s,12,0) in let total=lit+dist in
  df_dynamic_tables(iterate(df_dynamic_length,total,ints_set(ints_set(s,14,0),15,0),b,n,total),lit,dist);
/// Compression: df dynamic head over (s, b, n) returning ints.
fn df_dynamic_head(s:ints,b:ints,n:int)->ints =
  df_status(s)!=1 ? s : ints_get(s,11,0)>286 ? df_fail(s,2) :
  df_dynamic_lengths(df_table(iterate(df_code_length,ints_get(s,6,0)+4,iterate(df_zero,320,s,32),b,n),32,19,352,480,0),b,n);
/// Compression: df dynamic dist over (s, b, n) returning ints.
fn df_dynamic_dist(s:ints,b:ints,n:int)->ints =
  df_status(s)!=1 ? s : df_dynamic_head(df_read(ints_set(s,12,ints_get(s,6,0)+1),b,n,4),b,n);
/// Compression: df dynamic lit over (s, b, n) returning ints.
fn df_dynamic_lit(s:ints,b:ints,n:int)->ints =
  df_status(s)!=1 ? s : df_dynamic_dist(df_read(ints_set(s,11,ints_get(s,6,0)+257),b,n,5),b,n);
/// Compression: df dynamic over (s, b, n) returning ints.
fn df_dynamic(s:ints,b:ints,n:int)->ints = df_dynamic_lit(df_read(s,b,n,5),b,n);
/// Compression: df length base over (i) returning int.
fn df_length_base(i:int)->int = ints_get(ints(3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258),i,0);
/// Compression: df length extra over (i) returning int.
fn df_length_extra(i:int)->int = i<8?0:i==28?0:u32_shr(i-4,2);
/// Compression: df distance base over (i) returning int.
fn df_distance_base(i:int)->int =
  i<4 ? i+1 : 1+u32_shl(2+u32_and(i,1),u32_shr(i,1)-1);
/// Compression: df distance extra over (i) returning int.
fn df_distance_extra(i:int)->int = i<4?0:u32_shr(i,1)-1;
/// Compression: df copy step over (s, i, distance) returning ints.
fn df_copy_step(s:ints,i:int,distance:int)->ints =
  df_status(s)!=1 ? s : df_output(s,df_byte(s,8192+df_count(s)-distance));
/// Compression: df match copy over (s, distanceCode) returning ints.
fn df_match_copy(s:ints,distanceCode:int)->ints =
  df_status(s)!=1 ? s :
  let distance=df_distance_base(distanceCode)+ints_get(s,6,0) in let length=ints_get(s,16,0) in
  distance>df_count(s)-ints_get(s,20,0) || distance>ints_get(s,21,32768) ? df_fail(s,2) :
  length>df_capacity(s)-df_count(s) ? df_fail(s,3) :
  iterate(df_copy_step,length,ints_set(s,17,distance),distance);
/// Compression: df match distance over (s, b, n) returning ints.
fn df_match_distance(s:ints,b:ints,n:int)->ints =
  df_status(s)!=1 ? s : let code=ints_get(s,6,0) in code>29 ? df_fail(s,2) :
  df_match_copy(df_read(s,b,n,df_distance_extra(code)),code);
/// Compression: df match length over (s, b, n, symbol) returning ints.
fn df_match_length(s:ints,b:ints,n:int,symbol:int)->ints =
  df_status(s)!=1 ? s :
  df_match_distance(df_decode(ints_set(s,16,df_length_base(symbol-257)+ints_get(s,6,0)),b,n,416,800),b,n);
/// Compression: df match over (s, b, n, symbol) returning ints.
fn df_match(s:ints,b:ints,n:int,symbol:int)->ints =
  df_match_length(df_read(s,b,n,df_length_extra(symbol-257)),b,n,symbol);
/// Compression: df token value over (s, b, n) returning ints.
fn df_token_value(s:ints,b:ints,n:int)->ints =
  df_status(s)!=1 ? s : let symbol=ints_get(s,6,0) in
  symbol<256 ? df_output(s,symbol) :
  symbol==256 ? ints_set(s,5,ints_get(s,24,0)==1?2:0) :
  symbol<=285 ? df_match(s,b,n,symbol) : df_fail(s,2);
/// Compression: df token over (s, b, n) returning ints.
fn df_token(s:ints,b:ints,n:int)->ints = df_token_value(df_decode(s,b,n,384,512),b,n);
/// Compression: df stored byte over (s, i, b, start) returning ints.
fn df_stored_byte(s:ints,i:int,b:ints,start:int)->ints = df_output(s,df_byte(b,start+i));
/// Compression: df stored aligned over (s, b, n) returning ints.
fn df_stored_aligned(s:ints,b:ints,n:int)->ints =
  let p=ints_get(s,3,0) in n-p<4 ? df_fail(s,5) :
  let length=df_le16(b,p) in
  u32_xor(length,df_le16(b,p+2))!=65535 ? df_fail(s,2) :
  n-p-4<length ? df_fail(s,5) :
  length>df_capacity(s)-df_count(s) ? df_fail(s,3) :
  ints_set(ints_set(iterate(df_stored_byte,length,s,b,p+4),3,p+4+length),5,ints_get(s,24,0)==1?2:0);
/// Compression: df stored over (s, b, n) returning ints.
fn df_stored(s:ints,b:ints,n:int)->ints = df_stored_aligned(df_align(s),b,n);
/// Compression: df block kind over (s, b, n, kind) returning ints.
fn df_block_kind(s:ints,b:ints,n:int,kind:int)->ints =
  df_status(s)!=1 ? s : kind==0 ? df_stored(s,b,n) :
  kind==1 ? ints_set(df_fixed(s),5,1) : kind==2 ? ints_set(df_dynamic(s,b,n),5,1) : df_fail(s,2);
/// Compression: df block read over (s, b, n) returning ints.
fn df_block_read(s:ints,b:ints,n:int)->ints =
  df_block_kind(ints_set(s,24,u32_and(ints_get(s,6,0),1)),b,n,u32_shr(ints_get(s,6,0),1));
/// Compression: df block over (s, b, n) returning ints.
fn df_block(s:ints,b:ints,n:int)->ints = df_block_read(df_read(s,b,n,3),b,n);
/// Compression: df skip zero over (p, i, b, n) returning int.
fn df_skip_zero(p:int,i:int,b:ints,n:int)->int = p<n && df_byte(b,p)!=0 ? u32_add(p,1) : p;
/// Compression: df gzip string over (s, b, n) returning ints.
fn df_gzip_string(s:ints,b:ints,n:int)->ints =
  df_status(s)!=1 ? s : let start=ints_get(s,3,0) in
  let end=iterate(df_skip_zero,n-start,start,b,n) in
  end>=n ? df_fail(s,5) : ints_set(s,3,end+1);
/// Compression: df gzip extra over (s, b, n) returning ints.
fn df_gzip_extra(s:ints,b:ints,n:int)->ints =
  df_status(s)!=1 ? s : let p=ints_get(s,3,0) in
  n-p<2 ? df_fail(s,5) : let end=p+2+df_le16(b,p) in
  end>n ? df_fail(s,5) : ints_set(s,3,end);
/// Compression: df gzip hcrc over (s, b, n, start) returning ints.
fn df_gzip_hcrc(s:ints,b:ints,n:int,start:int)->ints =
  df_status(s)!=1 ? s : let p=ints_get(s,3,0) in
  n-p<2 ? df_fail(s,5) :
  u32_and(df_crc_span(s,b,start,p-start,0),65535)!=df_le16(b,p) ? df_fail(s,2) : ints_set(s,3,p+2);
/// Compression: df gzip ready over (s) returning ints.
fn df_gzip_ready(s:ints)->ints =
  df_status(s)!=1 ? s : ints_set(ints_set(ints_set(ints_set(ints_set(s,20,df_count(s)),18,1),19,4294967295),4,0),5,0);
/// Compression: df gzip crc header over (s, b, n) returning ints.
fn df_gzip_crc_header(s:ints,b:ints,n:int)->ints =
  df_gzip_ready(u32_and(ints_get(s,25,0),2)!=0 ? df_gzip_hcrc(s,b,n,ints_get(s,31,0)) : s);
/// Compression: df gzip comment over (s, b, n) returning ints.
fn df_gzip_comment(s:ints,b:ints,n:int)->ints =
  df_gzip_crc_header(u32_and(ints_get(s,25,0),16)!=0 ? df_gzip_string(s,b,n) : s,b,n);
/// Compression: df gzip name over (s, b, n) returning ints.
fn df_gzip_name(s:ints,b:ints,n:int)->ints =
  df_gzip_comment(u32_and(ints_get(s,25,0),8)!=0 ? df_gzip_string(s,b,n) : s,b,n);
/// Compression: df gzip optional over (s, b, n) returning ints.
fn df_gzip_optional(s:ints,b:ints,n:int)->ints =
  df_gzip_name(u32_and(ints_get(s,25,0),4)!=0 ? df_gzip_extra(s,b,n) : s,b,n);
/// Compression: df gzip header over (s, b, n) returning ints.
fn df_gzip_header(s:ints,b:ints,n:int)->ints =
  df_status(s)!=1 ? s : let p=ints_get(s,3,0) in
  n-p<10 ? df_fail(s,5) :
  df_byte(b,p)!=31 || df_byte(b,p+1)!=139 || df_byte(b,p+2)!=8 || df_byte(b,p+3)>=32 ? df_fail(s,2) :
  df_gzip_optional(ints_set(ints_set(ints_set(s,3,p+10),25,df_byte(b,p+3)),31,p),b,n);
/// Compression: df zlib header over (s, b, n) returning ints.
fn df_zlib_header(s:ints,b:ints,n:int)->ints =
  n<2 ? df_fail(s,5) :
  let cmf=df_byte(b,0) in let flags=df_byte(b,1) in let header=256*cmf+flags in
  let remainder=iterate(df_zlib_mod,16,header) in
  u32_and(cmf,15)!=8 || cmf>120 || remainder!=0 ? df_fail(s,2) :
  u32_and(flags,32)!=0 ? (n<6 ? df_fail(s,5) : df_fail(s,6)) :
  ints_set(ints_set(s,3,2),21,u32_shl(1,u32_shr(cmf,4)+8));
/// Compression: df zlib mod over (r, i) returning int.
fn df_zlib_mod(r:int,i:int)->int = let value=31*u32_shl(1,15-i) in r>=value ? u32_sub(r,value) : r;
/// Compression: df end over (s, p) returning ints.
fn df_end(s:ints,p:int)->ints = ints_set(ints_set(s,22,p),5,3);
/// Compression: df trailer aligned over (s, b, n, format) returning ints.
fn df_trailer_aligned(s:ints,b:ints,n:int,format:int)->ints =
  let p=ints_get(s,3,0) in
  format==0 ? df_end(s,p) :
  format==1 ? (n-p<4 ? df_fail(s,5) :
    // Adler is an unsigned word; native region loads can sign-extend its high bit.
    df_be32(b,p)!=u32_and(ints_get(s,18,1),4294967295) ? df_fail(s,2) : df_end(ints_set(s,3,p+4),p+4)) :
  n-p<8 ? df_fail(s,5) :
  df_le32(b,p)!=u32_xor(ints_get(s,19,0),4294967295) ||
    df_le32(b,p+4)!=df_count(s)-ints_get(s,20,0) ? df_fail(s,2) :
  let next=ints_set(ints_set(s,3,p+8),23,ints_get(s,23,0)+1) in
  p+8==n ? df_end(next,n) : df_gzip_header(next,b,n);
/// Compression: df trailer over (s, b, n, format) returning ints.
fn df_trailer(s:ints,b:ints,n:int,format:int)->ints = df_trailer_aligned(df_align(s),b,n,format);
/// Compression: df inflate done over (s) returning ints.
fn df_inflate_done(s:ints)->ints = df_status(s)!=1 || ints_get(s,5,0)==3 ? s : df_fail(s,5);
/// Compression: df inflate step over 5 parameters returning ints.
fn df_inflate_step(s:ints,i:int,b:ints,n:int,format:int)->ints =
  df_status(s)!=1 || ints_get(s,5,0)==3 ? s :
  ints_get(s,5,0)==0 ? df_block(s,b,n) :
  ints_get(s,5,0)==1 ? df_token(s,b,n) : df_trailer(s,b,n,format);
/// Compression: compression inflate over (s, b, n, format) returning ints.
fn compression_inflate(s:ints,b:ints,n:int,format:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<2048 ? df_fail(s,3) :
    !df_geometry(s,b,n,format) ? df_fail(df_init(s),4) :
    let init=df_init_format(s,format) in
    let head=format==0 ? init : format==1 ? df_zlib_header(init,b,n) : df_gzip_header(init,b,n) in
    df_inflate_done(iterate(df_inflate_step,8*n+2,head,b,n,format));
// Stored-block encoder: deterministic, bounded expansion, exact checksums.
/// Compression: df emit le16 over (s, v) returning ints.
fn df_emit_le16(s:ints,v:int)->ints = df_push(df_push(s,u32_and(v,255)),u32_and(u32_shr(v,8),255));
/// Compression: df emit le32 over (s, v) returning ints.
fn df_emit_le32(s:ints,v:int)->ints = df_emit_le16(df_emit_le16(s,u32_and(v,65535)),u32_shr(v,16));
/// Compression: df emit be32 over (s, v) returning ints.
fn df_emit_be32(s:ints,v:int)->ints =
  df_push(df_push(df_push(df_push(s,u32_shr(v,24)),u32_and(u32_shr(v,16),255)),u32_and(u32_shr(v,8),255)),u32_and(v,255));
/// Compression: df encode header over (s, format) returning ints.
fn df_encode_header(s:ints,format:int)->ints =
  format==0 ? s : format==1 ? df_push(df_push(s,120),1) :
  df_push(df_push(df_emit_le32(df_emit_le16(df_emit_le16(s,35615),8),0),0),255);
/// Compression: df encode tail over (s, b, n, format) returning ints.
fn df_encode_tail(s:ints,b:ints,n:int,format:int)->ints =
  df_status(s)!=1 ? s :
  let out=format==0 ? s : format==1 ? df_emit_be32(s,compression_adler32(b,0,n,1)) :
    df_emit_le32(df_emit_le32(s,df_crc_span(s,b,0,n,0)),n) in
  df_end(out,n);
/// Compression: df encode byte over (s, i, b, start) returning ints.
fn df_encode_byte(s:ints,i:int,b:ints,start:int)->ints = df_push(s,df_byte(b,start+i));
/// Compression: df encode word over (s, i, b, start) returning ints.
fn df_encode_word(s:ints,i:int,b:ints,start:int)->ints =
  df_status(s)!=1 ? s : df_push_word(s,df_word_at(b,start+4*i));
/// Compression: df encode span over (s, b, start, n) returning ints.
fn df_encode_span(s:ints,b:ints,start:int,n:int)->ints =
  iterate(df_encode_byte,u32_and(n,3),iterate(df_encode_word,u32_shr(n,2),s,b,start),b,start+4*u32_shr(n,2));
/// Compression: df store step over (s, clock, b, n) returning ints.
fn df_store_step(s:ints,clock:int,b:ints,n:int)->ints =
  df_status(s)!=1 || ints_get(s,5,0)==3 ? s :
  let start=ints_get(s,30,0) in let length=n-start>65535?65535:n-start in
  let final=start+length==n in
  let head=df_emit_le16(df_emit_le16(df_push(s,final?1:0),length),65535-length) in
  ints_set(ints_set(df_encode_span(head,b,start,length),30,start+length),5,final?3:0);
/// Compression: df encode owned byte over (s, i, start) returning ints.
fn df_encode_owned_byte(s:ints,i:int,start:int)->ints =
  df_status(s)!=1 ? s : df_push(s,df_byte(s,start+i));
/// Compression: df encode owned word over (s, i, start) returning ints.
fn df_encode_owned_word(s:ints,i:int,start:int)->ints =
  df_status(s)!=1 ? s : df_push_word(s,df_word_at(s,start+4*i));
/// Compression: df store owned step over (s, clock, n, base) returning ints.
fn df_store_owned_step(s:ints,clock:int,n:int,base:int)->ints =
  df_status(s)!=1 || ints_get(s,5,0)==3 ? s :
  let p=ints_get(s,30,0) in let length=n-p>65535?65535:n-p in
  let final=p+length==n in
  let head=df_emit_le16(df_emit_le16(df_push(s,final?1:0),length),65535-length) in
  let out=iterate(df_encode_owned_byte,u32_and(length,3),
    iterate(df_encode_owned_word,u32_shr(length,2),head,base+p),base+p+4*u32_shr(length,2)) in
  ints_set(ints_set(out,30,p+length),5,final?3:0);
/// Compression: compression store over (s, b, n, format) returning ints.
fn compression_store(s:ints,b:ints,n:int,format:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<2048 ? df_fail(s,3) :
    !df_geometry(s,b,n,format) ? df_fail(df_init(s),4) :
    df_encode_tail(iterate(df_store_step,n+1,df_encode_header(df_init_format(s,format),format),b,n),b,n,format);
// Greedy LZ77 encoder with a 1024-bucket previous-position table and the
// RFC fixed Huffman alphabet. Matching uses source bytes, including valid
// overlapping references. Hash collisions affect ratio, never correctness.
/// Compression: df reverse over (code, bits) returning int.
fn df_reverse(code:int,bits:int)->int =
  let a=u32_or(u32_shl(u32_and(code,21845),1),u32_and(u32_shr(code,1),21845)) in
  let b=u32_or(u32_shl(u32_and(a,13107),2),u32_and(u32_shr(a,2),13107)) in
  let c=u32_or(u32_shl(u32_and(b,3855),4),u32_and(u32_shr(b,4),3855)) in
  let d=u32_or(u32_shl(u32_and(c,255),8),u32_and(u32_shr(c,8),255)) in
  bits<=0 ? 0 : u32_shr(d,16-bits);
/// Compression: df write over (s, value, bits) returning ints.
fn df_write(s:ints,value:int,bits:int)->ints =
  df_status(s)!=1 ? s :
  let pending=ints_get(s,27,0) in
  let combined=u32_or(ints_get(s,26,0),u32_shl(value,pending)) in
  let count=pending+bits in
  let a=count>=8 ? df_push(s,u32_and(combined,255)) : s in
  let b=count>=16 ? df_push(a,u32_and(u32_shr(combined,8),255)) : a in
  ints_set(ints_set(b,26,u32_shr(combined,count>=16?16:count>=8?8:0)),27,u32_and(count,7));
/// Compression: df write finish over (s) returning ints.
fn df_write_finish(s:ints)->ints =
  let out=ints_get(s,27,0)>0 ? df_push(s,ints_get(s,26,0)) : s in
  ints_set(ints_set(out,26,0),27,0);
/// Compression: df write symbol over (s, symbol) returning ints.
fn df_write_symbol(s:ints,symbol:int)->ints =
  let bits=symbol<144?8:symbol<256?9:symbol<280?7:8 in
  let code=symbol<144?48+symbol:symbol<256?256+symbol:symbol<280?symbol-256:symbol-88 in
  df_write(s,df_reverse(code,bits),bits);
/// Compression: df length code over (length) returning int.
fn df_length_code(length:int)->int =
  length<=10 ? length-3 : length==258 ? 28 :
  length<=18 ? 8+u32_shr(length-11,1) : length<=34 ? 12+u32_shr(length-19,2) :
  length<=66 ? 16+u32_shr(length-35,3) : length<=130 ? 20+u32_shr(length-67,4) : 24+u32_shr(length-131,5);
/// Compression: df log2 16 over (value) returning int.
fn df_log2_16(value:int)->int =
  let a=value>=256?u32_shr(value,8):value in let b=a>=16?u32_shr(a,4):a in
  let c=b>=4?u32_shr(b,2):b in (value>=256?8:0)+(a>=16?4:0)+(b>=4?2:0)+(c>=2?1:0);
/// Compression: df distance code over (distance) returning int.
fn df_distance_code(distance:int)->int =
  distance<=4 ? distance-1 : let log=df_log2_16(distance-1) in
  2*log+u32_and(u32_shr(distance-1,log-1),1);
/// Compression: df write match over (s, length, distance) returning ints.
fn df_write_match(s:ints,length:int,distance:int)->ints =
  let l=df_length_code(length) in let d=df_distance_code(distance) in
  let a=df_write(df_write_symbol(s,257+l),length-df_length_base(l),df_length_extra(l)) in
  df_write(df_write(a,df_reverse(d,5),5),distance-df_distance_base(d),df_distance_extra(d));
// A byte view can prepend zero bytes and borrow an offset source span.
// The same LZ77 engine handles raw buffers and PNG scanlines.
/// Compression: df view byte over (b, i, start, prefix) returning int.
fn df_view_byte(b:ints,i:int,start:int,prefix:int)->int = i<prefix ? 0 : df_byte(b,start+i-prefix);
/// Compression: df word at over (b, p) returning int.
fn df_word_at(b:ints,p:int)->int =
  let index=u32_shr(p,2) in let shift=8*u32_and(p,3) in
  let low=ints_get(b,index,0) in
  shift==0 ? low : u32_or(u32_shr(low,shift),u32_shl(ints_get(b,index+1,0),32-shift));
/// Compression: df view hash over (b, p, start, prefix) returning int.
fn df_view_hash(b:ints,p:int,start:int,prefix:int)->int =
  let word=prefix==0 ? u32_and(df_word_at(b,start+p),16777215) :
    df_view_byte(b,p,start,prefix)+256*df_view_byte(b,p+1,start,prefix)+65536*df_view_byte(b,p+2,start,prefix) in
  u32_shr(u32_mul(word,2654435761),22);
/// Compression: df measure view over 8 parameters returning int.
fn df_measure_view(length:int,clock:int,b:ints,p:int,previous:int,start:int,prefix:int,maximum:int)->int =
  length>=maximum ? length :
  let a=start+p+length-prefix in let c=start+previous+length-prefix in
  maximum-length>=4 && df_word_at(b,a)==df_word_at(b,c) ? u32_add(length,4) :
  df_byte(b,a)==df_byte(b,c) ? u32_add(length,1) : length;
/// Compression: df find view over 6 parameters returning int.
fn df_find_view(b:ints,i:int,previous:int,n:int,start:int,prefix:int)->int =
  let available=n-i in
  let candidate=available>=3 && previous>=0 && previous<i && i-previous<=32768 &&
    (prefix==0 ? u32_and(df_word_at(b,start+previous),16777215)==u32_and(df_word_at(b,start+i),16777215) :
    df_view_byte(b,previous,start,prefix)==df_view_byte(b,i,start,prefix) &&
    df_view_byte(b,previous+1,start,prefix)==df_view_byte(b,i+1,start,prefix) &&
    df_view_byte(b,previous+2,start,prefix)==df_view_byte(b,i+2,start,prefix)) in
  let maximum=available<258?available:258 in
  candidate ? iterate(df_measure_view,maximum,3,b,i,previous,start,prefix,maximum) : 0;
/// Compression: df encode token over 5 parameters returning ints.
fn df_encode_token(s:ints,i:int,byte:int,length:int,distance:int)->ints =
  ints_set(length>=3 ? df_write_match(s,length,distance) : df_write_symbol(s,byte),30,i+(length>=3?length:1));
/// Compression: df encode view step over 6 parameters returning ints.
fn df_encode_view_step(s:ints,clock:int,b:ints,n:int,start:int,prefix:int)->ints =
  df_status(s)!=1 || ints_get(s,30,0)>=n ? s :
  let i=ints_get(s,30,0) in
  let available=n-i in let hash=available>=3 ? df_view_hash(b,i,start,prefix) : 0 in
  let previous=ints_get(s,32+hash,0)-start-1 in
  let length=df_find_view(b,i,previous,n,start,prefix) in
  df_encode_token(available>=3 ? ints_set(s,32+hash,start+i+1) : s,
    i,df_view_byte(b,i,start,prefix),length,i-previous);
// Owned source spans are read from the current arena before each mutation.
// The explicit output capacity keeps all writes disjoint from their bytes.
/// Compression: df encode owned step over (s, clock, n, start) returning ints.
fn df_encode_owned_step(s:ints,clock:int,n:int,start:int)->ints =
  df_status(s)!=1 || ints_get(s,30,0)>=n ? s :
  let i=ints_get(s,30,0) in let available=n-i in
  let hash=available>=3 ? df_view_hash(s,i,start,0) : 0 in
  let previous=ints_get(s,32+hash,0)-start-1 in
  let length=df_find_view(s,i,previous,n,start,0) in
  df_encode_token(available>=3 ? ints_set(s,32+hash,start+i+1) : s,
    i,df_byte(s,start+i),length,i-previous);
/// Compression: df encode fixed step over (s, clock, b, n) returning ints.
fn df_encode_fixed_step(s:ints,clock:int,b:ints,n:int)->ints = df_encode_view_step(s,0,b,n,0,0);
/// Compression: compression deflate over (s, b, n, format) returning ints.
fn compression_deflate(s:ints,b:ints,n:int,format:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<2048 ? df_fail(s,3) :
    !df_geometry(s,b,n,format) ? df_fail(df_init(s),4) :
    let init=df_encode_header(iterate(df_zero,1024,df_init_format(s,format),32),format) in
    let body=iterate(df_encode_fixed_step,n,df_write(init,3,3),b,n) in
    df_encode_tail(df_write_finish(df_write_symbol(body,256)),b,n,format);
// Operations: 0 inflate, 1 stored-block encode, 2 fixed-Huffman LZ77 encode.
/// Compression: compression transform over 5 parameters returning ints.
fn compression_transform(s:ints,b:ints,n:int,operation:int,format:int)->ints
  ensures ints_len(result)==ints_len(s)
  = operation==0 ? compression_inflate(s,b,n,format) :
    operation==1 ? compression_store(s,b,n,format) :
    operation==2 ? compression_deflate(s,b,n,format) : df_fail(s,4);
