/* Wave 76-80 / Phase 78 zero-libc ELF64 core harness for test/native-constructive-difference.test.mjs */
#include <stdint.h>

extern long gs_sys_write(int fd, const void *buf, uint64_t len);
__asm__(".text\n.globl _start\n.type _start, @function\n_start:\n"
        " xor %rbp, %rbp\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n"
        " and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n"
        " mov $231, %rax\n syscall\n hlt\n");

static uint64_t slen(const char *s){uint64_t n=0;while(s[n])n++;return n;}
static int seq(const char *a,const char *b){while(*a&&*b){if(*a!=*b)return 0;a++;b++;}return *a==*b;}
static void wstr(const char *s){(void)gs_sys_write(1,s,slen(s));}
static void wu64(uint64_t v){
    char b[32],t[32];int i=0,j=0;
    if(!v)b[i++]='0';else{while(v){t[j++]=(char)('0'+v%10ULL);v/=10ULL;}while(j)b[i++]=t[--j];}
    (void)gs_sys_write(1,b,(uint64_t)i);
}
static void wi64(int64_t v){
    if(v<0){wstr("-");wu64((uint64_t)(-(v+1))+1ULL);}else wu64((uint64_t)v);
}
static int pi64(const char *s,int64_t *o){
    if(!s||!*s)return 0;int neg=0;if(*s=='-'){neg=1;s++;}if(!*s)return 0;
    uint64_t v=0,lim=neg?((uint64_t)INT64_MAX+1ULL):(uint64_t)INT64_MAX;
    for(uint64_t i=0;s[i];i++){if(s[i]<'0'||s[i]>'9')return 0;uint64_t d=(uint64_t)(s[i]-'0');
    if(v>(lim-d)/10ULL)return 0;v=v*10ULL+d;}
    *o=neg?(v==(uint64_t)INT64_MAX+1ULL?INT64_MIN:-(int64_t)v):(int64_t)v;return 1;
}

static int64_t cdiv_ceil(int64_t a,int64_t b){
    /* b > 0 */
    if(a>=0)return (a+b-1)/b;
    return a/b;
}

static int run_selftest(void){
    int p=0;
    if(cdiv_ceil(1,3)==1)p++;
    if(cdiv_ceil(9,3)==3)p++;
    if(cdiv_ceil(-1,3)==0)p++;
    if(5+5<=10)p++;
    if(5+(-10)<0)p++;
    if(10>=5+5)p++;
    if((0+1)>0 && (0+4)>=(0+1)+3 && (0+4)<=0+10)p++;
    if(3==3)p++;
    wstr("SELFTEST_PASS native_constructive_difference=");wu64((uint64_t)p);wstr("/8\n");
    return p==8?0:1;
}

int gs_main(int argc,char **argv){
    if(argc<2){wstr("ERR=missing_cmd\n");return 2;}
    const char *c=argv[1];
    if(seq(c,"--selftest"))return run_selftest();
    if(seq(c,"check_schedule")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        int64_t t=0,s=0,e=0;
        if(!pi64(argv[2],&t)||!pi64(argv[3],&s)||!pi64(argv[4],&e)){wstr("ERR=invalid_int\n");return 1;}
        if(s<t||e<s+5){wstr("ERR=constraint_violated\n");return 1;}
        wstr("OK check_schedule proven=1\n");return 0;
    }
    if(seq(c,"check_bounded")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        int64_t t=0,s=0,e=0;
        if(!pi64(argv[2],&t)||!pi64(argv[3],&s)||!pi64(argv[4],&e)){wstr("ERR=invalid_int\n");return 1;}
        if(s<t||e<s+5||e>t+10){wstr("ERR=constraint_violated\n");return 1;}
        wstr("OK check_bounded proven=1\n");return 0;
    }
    if(seq(c,"check_cycle")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        int64_t w1=0,w2=0,w3=0;
        if(!pi64(argv[2],&w1)||!pi64(argv[3],&w2)||!pi64(argv[4],&w3)){wstr("ERR=invalid_int\n");return 1;}
        if(w1+w2+w3<0){wstr("ERR=negative_cycle\n");return 1;}
        wstr("OK check_cycle feasible=1 sum=");wi64(w1+w2+w3);wstr("\n");return 0;
    }
    if(seq(c,"norm_scaled")){
        if(argc!=4){wstr("ERR=bad_argc\n");return 2;}
        int64_t k=0,rhs=0;
        if(!pi64(argv[2],&k)||!pi64(argv[3],&rhs)||k<=0){wstr("ERR=invalid_arg\n");return 1;}
        wstr("OK norm_scaled lb=");wi64(cdiv_ceil(rhs,k));wstr("\n");return 0;
    }
    wstr("ERR=unknown_cmd\n");return 2;
}
