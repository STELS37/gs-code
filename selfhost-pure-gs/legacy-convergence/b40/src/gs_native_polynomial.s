.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_polynomial.s
# Zero-libc x86-64 port of tick-charge & monomial linearity rules from src/native-polynomial.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

parse_u64:
    xor %rax, %rax; xor %rdx, %rdx
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pl_pu_f
.pl_pu_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pl_pu_o
    cmp $'0', %cl; jb .pl_pu_f; cmp $'9', %cl; ja .pl_pu_f
    sub $'0', %cl
    mov %rax, %r8; movabs $100000000000000000, %r9; cmp %r9, %r8; ja .pl_pu_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .pl_pu_l
.pl_pu_o: mov $1, %edx; ret
.pl_pu_f: xor %eax, %eax; xor %edx, %edx; ret

write_u64:
    push %rbx
    mov %rdi, %rax
    lea buf+31(%rip), %rsi
    movb $0, (%rsi)
    mov $10, %ecx
    test %rax, %rax
    jnz .wu_l
    dec %rsi; movb $'0', (%rsi); jmp .wu_w
.wu_l:
    test %rax, %rax; jz .wu_w
    xor %edx, %edx; div %rcx; add $'0', %dl; dec %rsi; mov %dl, (%rsi); jmp .wu_l
.wu_w:
    lea buf+31(%rip), %rdx; sub %rsi, %rdx; mov $1, %edi; call gs_sys_write_all
    pop %rbx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_chg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_chg
    mov %r15, %rdi; lea s_nlc(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_nlc
    mov %r15, %rdi; lea s_lim(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_lim
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_lim:  mov $1, %edi; lea s_lim_out(%rip), %rsi; call write_cstr; jmp exit_ok

# charge <u64> -> 1 + ceil(bit_length(v)/64) (bit_length(0)=1 -> 2)
.cmd_chg:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    test %rax, %rax
    jz .chg_2
    bsr %rax, %rcx
    inc %rcx
    add $63, %rcx
    shr $6, %rcx
    inc %rcx
    jmp .chg_out
.chg_2:
    mov $2, %rcx
.chg_out:
    mov %rcx, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    jmp exit_ok

# is-nonlinear <powers_len> <first_exp> -> 1 if len>2 or (len==2 and exp!=1), else 0
.cmd_nlc:
    cmp $4, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    mov %rax, %rbx
    mov 24(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    cmp $2, %rbx; ja .nl_1
    cmp $2, %rbx; jne .nl_0
    cmp $1, %rax; jne .nl_1
.nl_0: mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.nl_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .bss
buf: .skip 64

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_chg:      .asciz "charge"
s_nlc:      .asciz "is-nonlinear"
s_lim:      .asciz "limits"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_nl:       .asciz "\n"
s_lim_out:  .asciz "word_bits=64 max_safe_exp=9007199254740991\n"
s_info_out: .asciz "gs_native_polynomial cmds=info,charge,is-nonlinear,limits\n"
s_unknown:  .asciz "error: unknown command\n"
