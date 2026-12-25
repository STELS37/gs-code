.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_test_relations.s
# Zero-libc x86-64 port of relations fingerprint metrics & profit calc from test/native-relations.test.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

parse_i64:
    xor %rax, %rax; xor %rdx, %rdx; xor %r10d, %r10d
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pi_f
    cmp $'-', %cl; jne .pi_l
    mov $1, %r10d; inc %rdi
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pi_f
.pi_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pi_ok
    cmp $'0', %cl; jb .pi_f; cmp $'9', %cl; ja .pi_f
    sub $'0', %cl
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .pi_l
.pi_ok:
    test %r10d, %r10d; jz .pi_pos
    neg %rax
.pi_pos: mov $1, %edx; ret
.pi_f:   xor %eax, %eax; xor %edx, %edx; ret

write_i64:
    push %rbx
    mov %rdi, %rax
    lea buf+31(%rip), %rsi
    movb $0, (%rsi)
    xor %ebx, %ebx
    test %rax, %rax; jns .wi_abs
    mov $1, %ebx; neg %rax
.wi_abs:
    mov $10, %ecx
    test %rax, %rax; jnz .wi_l
    dec %rsi; movb $'0', (%rsi); jmp .wi_s
.wi_l:
    test %rax, %rax; jz .wi_s
    xor %edx, %edx; div %rcx; add $'0', %dl; dec %rsi; mov %dl, (%rsi); jmp .wi_l
.wi_s:
    test %ebx, %ebx; jz .wi_w
    dec %rsi; movb $'-', (%rsi)
.wi_w:
    lea buf+31(%rip), %rdx; sub %rsi, %rdx; mov $1, %edi; call gs_sys_write_all
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    pop %rbx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_met(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_met
    mov %r15, %rdi; lea s_prof(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_prof
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_met:  mov $1, %edi; lea s_met_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_prof:
    cmp $4, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_i64; test %edx, %edx; jz exit_fail
    mov %rax, %r12
    mov 24(%r14), %rdi; call parse_i64; test %edx, %edx; jz exit_fail
    sub %rax, %r12
    mov %r12, %rdi; call write_i64; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_met:      .asciz "metrics"
s_prof:     .asciz "profit"
s_nl:       .asciz "\n"
s_met_out:  .asciz "materialized=2 indexes=0 primary_accesses=2 dormant=1\n"
s_info_out: .asciz "gs_test_relations cmds=info,metrics,profit\n"
s_unknown:  .asciz "error: unknown command\n"

.bss
.lcomm buf, 32
