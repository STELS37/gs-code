function fail(msg){print "ZLIB_VALID_TRAILER_FIXTURE_FAIL row=" NR " " msg > "/dev/stderr";exit 1}
function nib(c){return index("0123456789abcdef",c)-1}
function byte(h,i){return 16*nib(substr(h,2*i+1,1))+nib(substr(h,2*i+2,1))}
# Same validated rows and state bytes as the independent per-case generator.
# Only packet layout and four-byte writer change. Keep the original fallback.
function word(x){printf "%c%c%c%c",x%256,int(x/256)%256,int(x/65536)%256,int(x/16777216)%256 > file}
function sguard(j){return 3053977600+j}
function pad(j){return 1985229328+j}
function bpad(j){return 2526412800+j}
function emit(mode,k,j){
  file=d "/batch-" sprintf("%05d",++batches) ".input"
  word(94785);word(0);word(16384);word(0)
  for(j=0;j<2304;j++)word(sguard(j))
  for(k=0;k<32*2304;k++)word(k<used*2304?whole_input[k]:pad(k))
  word(used)
  for(j=0;j<2304;j++)word(sguard(j))
  for(j=0;j<64;j++)word(2030000000+j)
  for(j=0;j<16384;j++)word(1860000000+j)
  for(k=0;k<32*512;k++)word(k<used*512?whole_b[k]:bpad(k))
  close(file)
  file=d "/batch-" sprintf("%05d",batches) ".expected"
  for(j=0;j<2304;j++)word(sguard(j))
  for(k=0;k<32*2304;k++)word(k<used*2304?whole_expected[k]:pad(k))
  word(used)
  for(j=0;j<2304;j++)word(sguard(j))
  for(j=0;j<64;j++)word(j<2*used?raw_cursor[j]:2030000000+j)
  for(k=0;k<32*512;k++)word(k<used*512?whole_b[k]:bpad(k))
  close(file)
  used=0
}
function put(a,idx,v, j,p,old){j=int(idx/4);p=256^(idx%4);old=int(a[j]/p)%256;a[j]+=(v-old)*p}
BEGIN{FS="\t"}
NR==1{if($0!="id\tkind\tstrategy\tfirst_type\traw_bytes\traw_hex\tzlib_hex\tadler_u32")fail("header");next}
{
if(NF!=8||$1!=sprintf("%05d",NR-1)||$5!~/^(0|[1-9][0-9]*)$/||$8!~/^(0|[1-9][0-9]*)$/||$4!~/^[01]$/)fail("shape");
n=$5+0;m=length($7)/2;kind=$2;strategy=$3;type=$4+0;raw=$6;enc=$7;a=$8+0;
if(n>512||m<8||m>2044||m!=int(m)||a>4294967295||enc~/[^0-9a-f]/)fail("bounds");
if((n==0&&raw!="-")||(n>0&&(length(raw)!=2*n||raw~/[^0-9a-f]/)))fail("raw");
if(kind!="dense"&&kind!="single"&&kind!="boundary"&&kind!="target")fail("kind");
if(strategy!="stored"&&strategy!="fixed")fail("strategy");
c0=byte(enc,0);c1=byte(enc,1);head=byte(enc,2);
if(c0%16!=8||int(c0/16)>7||(256*c0+c1)%31!=0||int(c1/32)%2!=0||int(head/2)%4!=type||head%2!=1)fail("standard header");
if(strategy=="stored"&&type!=0)fail("stored strategy");
s1=1;s2=0;for(i=0;i<n;i++){v=byte(raw,i);s1=(s1+v)%65521;s2=(s2+s1)%65521}
expected=65536*s2+s1;trailer=byte(enc,m-4)*16777216+byte(enc,m-3)*65536+byte(enc,m-2)*256+byte(enc,m-1);
if(a!=expected||a!=trailer)fail("adler word");
if(type==0){if(m!=n+11||byte(enc,3)+256*byte(enc,4)!=n||byte(enc,5)+256*byte(enc,6)!=65535-n)fail("stored block");for(i=0;i<n;i++)if(byte(raw,i)!=byte(enc,7+i))fail("stored bytes")}
for(i=0;i<2304;i++)s[i]=123456789+19*NR+i;
s[0]=1;s[1]=8192;s[2]=n;s[3]=m-4;s[4]=0;s[5]=2;s[18]=a;s[21]=32768;s[22]=0;s[23]=0;s[24]=1;s[2046]=1;s[2047]=1024;
for(i=0;i<n;i++)put(s,8192+i,byte(raw,i));
for(i=0;i<512;i++)b[i]=2779054080+i;for(i=0;i<m;i++)put(b,i,byte(enc,i));b[511]=m;
base=used*2304;
for(i=0;i<2304;i++)whole_input[base+i]=s[i];
for(i=0;i<512;i++)whole_b[used*512+i]=b[i];
raw_cursor[2*used]=m+2048*used;raw_cursor[2*used+1]=m+2048*used;
s[3]=m;s[5]=3;s[22]=m;
for(i=0;i<2304;i++)whole_expected[base+i]=s[i];
used++;if(used==32)emit();
rows++;raw_total+=n;z_total+=m;types[type]++;high+=(a>=2147483648);low+=(a<2147483648);kinds[kind]++;strategies[strategy]++;if(kind=="target")targets[s2]++;if(kind=="single"&&strategy=="stored")singles[byte(raw,0)]++;if(kind=="dense"&&strategy=="stored")dense[n]++;
}
END{
if(rows!=1102||raw_total!=77336||z_total!=63686||types[0]!=640||types[1]!=462||high!=188||low!=914||strategies["stored"]!=551||strategies["fixed"]!=551||kinds["dense"]!=514||kinds["single"]!=512||kinds["boundary"]!=60||kinds["target"]!=16)fail("denominator");
for(i=0;i<=256;i++)if(dense[i]!=1)fail("dense coverage");for(i=0;i<256;i++)if(singles[i]!=1)fail("all octets");if(targets[0]!=2||targets[1]!=2||targets[32766]!=2||targets[32767]!=2||targets[32768]!=2||targets[32769]!=2||targets[32770]!=2||targets[65520]!=2)fail("threshold coverage");
if(used>0)emit();if(batches!=35)fail("batch denominator");
print "batches=" batches " generated=" rows " high_bit=" high " low_bit=" low " stored_first=" types[0] " fixed_first=" types[1] " raw_bytes=" raw_total " zlib_bytes=" z_total
}
