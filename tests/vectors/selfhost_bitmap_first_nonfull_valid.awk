function fail(msg){print "BITMAP_NONFULL_FIXTURE_FAIL " msg > "/dev/stderr";exit 1}
function word(x,j){for(j=0;j<4;j++){printf "%c",x%256 > file;x=int(x/256)}}
function scratch_words(){word(19088743);word(2309737967);word(4294967295);word(2147483648)}
function packet(a,b,c,e,id,i,first,bid,position){id=sprintf("%05d",++cases);s[0]=a;s[1]=b;s[2]=c;s[3]=e;s[4]=305419896+cases;s[5]=4294967295-cases;s[6]=2147483648+cases;s[7]=4294901760-cases;
first=4;for(i=0;i<4;i++){if(s[i]<0||s[i]>4294967295||s[i]!=int(s[i]))fail("word");if(first==4&&s[i]!=4294967295)first=i}h[first]++;
bid=sprintf("%03d",int((cases-1)/128)+1);position=(cases-1)%128;
file=d "/batch-" bid ".input";if(position==0){word(1033);word(0);scratch_words()}for(i=0;i<8;i++)word(s[i]);
s[4]=first;file=d "/batch-" bid ".expected";if(position==0)scratch_words();for(i=0;i<8;i++)word(s[i]);
if(position==127){word(128);scratch_words();close(file);file=d "/batch-" bid ".input";word(128);scratch_words();close(file)}}
BEGIN{
full=4294967295;v[0]=0;v[1]=full;v[2]=4294967294;v[3]=2147483647;v[4]=2147483648;v[5]=2147483649;v[6]=1431655765;v[7]=2863311530;
for(i=0;i<8;i++)for(j=0;j<8;j++)for(k=0;k<8;k++)for(l=0;l<8;l++)packet(v[i],v[j],v[k],v[l]);
for(i=0;i<4;i++){for(j=0;j<32;j++){x=full-2^j;packet(i==0?x:full,i==1?x:full,i==2?x:full,i==3?x:full)}}
for(p=0;p<4;p++)for(j=0;j<64;j++){x=full-2^((7*j+5*p)%32);t0=v[(j+3)%8];t1=v[(j+4)%8];t2=v[(j+7)%8];packet(p==0?x:full,p==1?x:p>1?full:t0,p==2?x:p>2?full:t1,p==3?x:t2)}
if(cases!=4480||cases%128!=0||cases/128!=35||h[0]!=3680||h[1]!=544||h[2]!=152||h[3]!=103||h[4]!=1)fail("denominator");print "generated=" cases " batches=" cases/128 " ordinal0=" h[0] " ordinal1=" h[1] " ordinal2=" h[2] " ordinal3=" h[3] " ordinal4=" h[4]
}
