function fail(msg){print "LCS_LOCAL_SEQ_FIXTURE_FAIL " msg > "/dev/stderr";exit 1}
function word(x){if(x<0)x+=4294967296;printf "%c%c%c%c",x%256,int(x/256)%256,int(x/65536)%256,int(x/16777216)%256 > file}
function binary_digit(x,j, i){for(i=0;i<j;i++)x=int(x/2);return x%2==0?-1:0}
function ternary_digit(x,j, i,d){for(i=0;i<j;i++)x=int(x/3);d=x%3;return d==0?-2147483648:d==1?0:2147483647}
function fill_pair(n,m,k,seed,i){
for(i=0;i<n;i++)A[i]=k==0?7:k==1?i%8:k==2?(i*17+seed)%11-5:k==3?i:i%3==0?-2147483648:i%3==1?0:2147483647;
for(i=0;i<m;i++)B[i]=k==0?7:k==1?100+i%7:k==2?(i*13+seed)%11-5:k==3?m-1-i:i%3==0?2147483647:i%3==1?0:-2147483648;
}
# mode: 0 admitted, 1 short capacity, 2 zero capacity, 3 workspace overlaps a,
# 4 two input spans overlap, 5 count outside the bounded domain (still backed).
function scratch_words(){word(2166572391);word(1985229328)}
function emit_case(n,m,mode, id,a,b,w,wcap,status,i,j,diag,h,value,bid,position){
id=++cases;a=2+id%8;b=a+n+id%5;wcap=m+2+id%7;w=b+m+id%9;if(id%3==0)w=1016-wcap;
if(mode==1)wcap=m+1;if(mode==2)wcap=0;if(mode==3)w=a;if(mode==4)b=a+n-1;
if(a<2||b<2||w<2||a+n>1016||b+m>1016||w+wcap>1016||wcap<0)fail("fully backed geometry");
status=(mode==1||mode==2)?2:mode==0?1:3;statuses[status]++;
for(i=0;i<1024;i++)s[i]=1000000+31*id+i;for(i=0;i<n;i++)s[a+i]=A[i];for(j=0;j<m;j++)s[b+j]=B[j];
s[1016]=a;s[1017]=n;s[1018]=b;s[1019]=m;s[1020]=w;s[1021]=wcap;
bid=sprintf("%03d",int((id-1)/32)+1);position=(id-1)%32;
file=d "/batch-" bid ".input";if(position==0){word(32773);word(0);scratch_words()}for(i=0;i<1024;i++)word(s[i]);
s[0]=status;s[1]=-1;
if(status==1){
 if(a+n>b||b+m>w||wcap<m+2)fail("admitted intervals");
 for(j=0;j<=m;j++)prev[j]=0;diag=0;
 # Independent two-row dynamic programming oracle.
 for(i=0;i<n;i++){
   cur[0]=0;diag=m>0?prev[m]:0;
   for(j=1;j<=m;j++)cur[j]=A[i]==B[j-1]?prev[j-1]+1:(prev[j]>cur[j-1]?prev[j]:cur[j-1]);
   for(j=0;j<=m;j++)prev[j]=cur[j];
 }
 s[1]=prev[m];for(j=0;j<=m;j++)s[w+j]=prev[j];s[w+m+1]=diag;
 lcs_total+=s[1];work_cells+=m+2;unchanged+=1024-(m+4);length_a[n]++;length_b[m]++;if(s[1]==0)lcs_zero++;if(n==m&&s[1]==n)lcs_full++;
}else{unchanged+=1022}
file=d "/batch-" bid ".expected";if(position==0)scratch_words();for(i=0;i<1024;i++)word(s[i]);
if(position==31){word(32);scratch_words();close(file);file=d "/batch-" bid ".input";word(32);scratch_words();close(file)}
}
BEGIN{
idx=0;for(n=0;n<=4;n++)for(x=0;x<2^n;x++){bn[idx]=n;bc[idx++]=x}if(idx!=31)fail("binary domain");
for(x=0;x<31;x++)for(y=0;y<31;y++){n=bn[x];m=bn[y];for(i=0;i<n;i++)A[i]=binary_digit(bc[x],i);for(j=0;j<m;j++)B[j]=binary_digit(bc[y],j);emit_case(n,m,0)}
idx=0;for(n=0;n<=3;n++)for(x=0;x<3^n;x++){tn[idx]=n;tc[idx++]=x}if(idx!=40)fail("ternary domain");
for(x=0;x<40;x++)for(y=0;y<40;y++){n=tn[x];m=tn[y];for(i=0;i<n;i++)A[i]=ternary_digit(tc[x],i);for(j=0;j<m;j++)B[j]=ternary_digit(tc[y],j);emit_case(n,m,0)}
for(n=0;n<=256;n++){m=(73*n)%257;fill_pair(n,m,n%5,17*n%257);emit_case(n,m,0)}
e[0]=0;e[1]=1;e[2]=63;e[3]=64;e[4]=127;e[5]=128;e[6]=255;e[7]=256;
for(x=0;x<8;x++)for(y=0;y<8;y++){n=e[x];m=e[y];fill_pair(n,m,(x+y)%5,31*x+17*y);emit_case(n,m,0)}
for(k=0;k<2;k++){fill_pair(256,256,k,0);emit_case(256,256,0)}
for(m=0;m<=256;m++){n=(19*m)%257;fill_pair(n,m,m%5,11*m);emit_case(n,m,1)}
for(x=0;x<16;x++){n=x;m=2*x;fill_pair(n,m,x%5,x);emit_case(n,m,2)}
for(x=0;x<32;x++){n=1+x%17;m=1+(5*x)%19;fill_pair(n,m,x%5,x);emit_case(n,m,3);emit_case(n,m,4)}
for(x=0;x<8;x++){n=x%2?257:16+x;m=x%2?16+x:257;fill_pair(n,m,x%5,x);emit_case(n,m,5)}
if(cases!=3229||statuses[1]!=2884||statuses[2]!=273||statuses[3]!=72||lcs_total!=16139||lcs_zero!=448||lcs_full!=76||work_cells!=53446||unchanged!=3246592)fail("denominator");for(i=0;i<=256;i++)if(length_a[i]<1||length_b[i]<1)fail("length coverage");
# Final partial region: every unused block is a canary, count and mirror follow.
remaining=cases%32;extra=(32-remaining)*1024;batch_count=int((cases+31)/32);if(remaining!=29||extra!=3072||batch_count!=101)fail("batch denominator");
bid=sprintf("%03d",batch_count);base=32*int(cases/32);
file=d "/batch-" bid ".input";for(i=0;i<extra;i++)word(2000000000+base+i);word(remaining);scratch_words();close(file);
file=d "/batch-" bid ".expected";for(i=0;i<extra;i++)word(2000000000+base+i);word(remaining);scratch_words();close(file);
print "generated=" cases " batches=" batch_count " padding_cells=" extra " admitted=" statuses[1] " capacity=" statuses[2] " geometry=" statuses[3] " lcs_total=" lcs_total " zero=" lcs_zero " full=" lcs_full " workspace_cells=" work_cells " unchanged_cells=" unchanged
}
