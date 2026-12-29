function fail(msg){print "LIMB_ORDER_INDEX_FIXTURE_FAIL " msg > "/dev/stderr";exit 1}
function word(x,j){if(x<0)x+=4294967296;for(j=0;j<4;j++){printf "%c",x%256 > file;x=int(x/256)}}
function digit(x,j, i,q){for(i=0;i<j;i++)x=int(x/3);q=x%3;return q==0?0:q==1?1:65535}
function receipt(off,x){if(x<0){s[off]=0;s[off+1]=0;s[off+2]=0}else{s[off]=1;s[off+1]=x%65536;s[off+2]=int(x/65536)}}
function slot_value_a(n,used){return used>2?-1:(n>0?A[0]:0)+65536*(n>1?A[1]:0)}
function slot_value_b(n,used){return used>2?-1:(n>0?B[0]:0)+65536*(n>1?B[1]:0)}
function emit_case(n,m,sgna,sgnb,limit, id,i,ua,ub,ca,cb,sa,sb,mag,ord,ia,ib,la,lb,bid,position){
if(n<0||m<0||n>12||m>12||limit<0||limit>4294967295)fail("bounds");
ua=0;ca=0;for(i=0;i<n;i++){if(A[i]<0||A[i]>65535||A[i]!=int(A[i]))fail("limb A");if(A[i]!=0){ua=i+1;ca++}}
ub=0;cb=0;for(i=0;i<m;i++){if(B[i]<0||B[i]>65535||B[i]!=int(B[i]))fail("limb B");if(B[i]!=0){ub=i+1;cb++}}
sgna=ua==0?0:sgna;sgnb=ub==0?0:sgnb;
if((sgna!=0&&sgna!=1)||(sgnb!=0&&sgnb!=1))fail("sign");
sa=ua==0?0:sgna?-1:1;sb=ub==0?0:sgnb?-1:1;
mag=ua<ub?-1:ua>ub?1:0;if(mag==0)for(i=ua-1;i>=0;i--)if(mag==0&&A[i]!=B[i])mag=A[i]<B[i]?-1:1;
ord=sa<sb?-1:sa>sb?1:sa*mag;
ia=sa<0?-1:slot_value_a(n,ua);ib=sb<0?-1:slot_value_b(m,ub);
la=sa<0?0:ia<0||ia>limit?limit:ia;lb=sb<0?0:ib<0||ib>limit?limit:ib;
id=sprintf("%05d",++cases);for(i=0;i<128;i++)s[i]=1000000+31*cases+i;
s[4]=sgna;for(i=0;i<n;i++)s[5+i]=A[i];s[24]=sgnb;for(i=0;i<m;i++)s[25+i]=B[i];
s[96]=n;s[97]=m;s[98]=limit%65536;s[99]=int(limit/65536);
bid=sprintf("%03d",int((cases-1)/64)+1);position=(cases-1)%64;
file=d "/batch-" bid ".input";if(position==0){word(8193);word(0)}for(i=0;i<128;i++)word(s[i]);
s[100]=sa;s[101]=sb;s[102]=mag;s[103]=ord;s[104]=ua!=0;s[105]=ub!=0;s[106]=ua;s[107]=ub;s[108]=ca;s[109]=cb;s[110]=sa<0;s[111]=sb<0;
receipt(112,ia);receipt(115,ib);receipt(118,la);receipt(121,lb);s[124]=1;s[125]=1;
file=d "/batch-" bid ".expected";for(i=0;i<128;i++)word(s[i]);
if(position==63){word(64);close(file);file=d "/batch-" bid ".input";word(64);close(file)}
orders[ord]++;mags[mag]++;valid_index+=(ia>=0)+(ib>=0);invalid_index+=(ia<0)+(ib<0);wide+=(ua>2)+(ub>2);zero+=(ua==0)+(ub==0);negative+=(sa<0)+(sb<0);leading+=(n>ua)+(m>ub);limits[limit]++;lengths[n]++;lengths[m]++;if(ia==4294967295||ib==4294967295)max_index++;
}
function fill_pair(n,m,k,seed,i){
for(i=0;i<n;i++)A[i]=k==0?0:k==1?65535:k==2?(i==0?1:0):k==3?(i==n-1?32768:0):k==4?(i*7919+seed*3571)%65536:i%3==0?32768:i%3==1?32767:0;
for(i=0;i<m;i++)B[i]=k==0?0:k==1?65535:k==2?(i==0?1:0):k==3?(i==m-1?32768:0):k==4?(i*1009+seed*9337)%65536:i%3==0?32767:i%3==1?32768:0;
}
function fill_values(n,m,x,y,i){for(i=0;i<n;i++){A[i]=x%65536;x=int(x/65536)}for(i=0;i<m;i++){B[i]=y%65536;y=int(y/65536)}}
BEGIN{
lim[0]=0;lim[1]=1;lim[2]=65535;lim[3]=65536;lim[4]=2147483647;lim[5]=2147483648;lim[6]=4294967295;
slots=0;for(n=0;n<=2;n++)for(x=0;x<3^n;x++){nz=0;for(i=0;i<n;i++)nz+=(digit(x,i)!=0);for(g=0;g<=(nz>0);g++){sn[slots]=n;sc[slots]=x;ss[slots]=g;slots++}}
if(slots!=23)fail("small lattice");
for(x=0;x<slots;x++)for(y=0;y<slots;y++){n=sn[x];m=sn[y];for(i=0;i<n;i++)A[i]=digit(sc[x],i);for(i=0;i<m;i++)B[i]=digit(sc[y],i);for(k=0;k<7;k++)emit_case(n,m,ss[x],ss[y],lim[k])}
for(n=0;n<=12;n++)for(m=0;m<=12;m++)for(k=0;k<6;k++){fill_pair(n,m,k,n*13+m*7+k);emit_case(n,m,(n+m+k)%2,(n+2*m+k)%2,lim[(n+m+k)%7])}
value[0]=0;value[1]=1;value[2]=65535;value[3]=65536;value[4]=2147483647;value[5]=2147483648;value[6]=4294967294;value[7]=4294967295;value[8]=4294967296;value[9]=4294967297;
for(x=0;x<10;x++)for(y=0;y<10;y++)for(g=0;g<4;g++){n=3+(x+y)%10;m=3+(2*x+y)%10;fill_values(n,m,value[x],value[y]);emit_case(n,m,g%2,int(g/2),lim[(x+y+g)%7])}
for(x=0;x<10;x++)for(k=0;k<7;k++)for(g=0;g<4;g++){n=3+x%10;m=12;fill_values(n,m,value[x],value[x]);emit_case(n,m,g%2,int(g/2),lim[k])}
if(cases!=5397||valid_index!=5543||invalid_index!=5251||wide!=1286||zero!=1570||negative!=4618||leading!=3978||max_index!=387||orders[-1]!=2352||orders[0]!=693||orders[1]!=2352||valid_index+invalid_index!=2*cases)fail("denominator");for(i=0;i<=12;i++)if(lengths[i]==0)fail("length domain");for(i=0;i<7;i++)if(limits[lim[i]]==0)fail("limit domain");
# Final partial region: every unused block is a canary, count is the last cell.
remaining=cases%64;extra=(64-remaining)*128;batch_count=int((cases+63)/64);if(remaining!=21||extra!=5504||batch_count!=85)fail("batch denominator");
bid=sprintf("%03d",batch_count);base=64*int(cases/64);
file=d "/batch-" bid ".input";for(i=0;i<extra;i++)word(2000000000+base+i);word(remaining);close(file);
file=d "/batch-" bid ".expected";for(i=0;i<extra;i++)word(2000000000+base+i);word(remaining);close(file);
print "generated=" cases " batches=" batch_count " padding_cells=" extra " valid_index=" valid_index " invalid_index=" invalid_index " wide=" wide " zero=" zero " negative=" negative " leading_zero_capacity=" leading " max_index_cases=" max_index " less=" orders[-1] " equal=" orders[0] " greater=" orders[1]
}
