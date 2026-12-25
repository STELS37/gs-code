.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_motion.s
# Zero-libc x86-64 port of constants & phase math from src/native-motion.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

write_u64:
    push %rbx; sub $32, %rsp
    mov %rdi, %rax; lea 31(%rsp), %rbx; movb $0, (%rbx); mov $10, %rcx
    test %rax, %rax; jnz .mo_wu_l
    dec %rbx; movb $'0', (%rbx); jmp .mo_wu_e
.mo_wu_l:
    test %rax, %rax; jz .mo_wu_e
    xor %edx, %edx; div %rcx; add $'0', %dl; dec %rbx; mov %dl, (%rbx); jmp .mo_wu_l
.mo_wu_e:
    mov $1, %edi; mov %rbx, %rsi; lea 31(%rsp), %rdx; sub %rbx, %rdx
    call gs_sys_write_all
    add $32, %rsp; pop %rbx; ret

parse_u64:
    xor %rax, %rax; xor %rdx, %rdx
    movzbl (%rdi), %ecx; test %cl, %cl; jz .mo_pu_f
.mo_pu_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .mo_pu_o
    cmp $'0', %cl; jb .mo_pu_f; cmp $'9', %cl; ja .mo_pu_f
    sub $'0', %cl
    mov %rax, %r8; movabs $1000000000000000, %r9; cmp %r9, %r8; ja .mo_pu_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .mo_pu_l
.mo_pu_o: mov $1, %edx; ret
.mo_pu_f: xor %eax, %eax; xor %edx, %edx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall
print_true: mov $1, %edi; lea s_true(%rip), %rsi; call write_cstr; jmp exit_ok
print_false: mov $1, %edi; lea s_false(%rip), %rsi; call write_cstr; jmp exit_ok

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_ev(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ev
    mov %r15, %rdi; lea s_unit(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_unit
    mov %r15, %rdi; lea s_den(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_den
    mov %r15, %rdi; lea s_phase(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_phase
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_unit: mov $1, %edi; lea s_unit_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_den:  mov $1, %edi; lea s_den_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_ev:
    cmp $3, %r13; jne print_false
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_linear(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz print_true
    mov %r12, %rdi; lea s_smooth(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz print_true
    jmp print_false

# phase <elapsed> <duration>: floor(elapsed*1024/duration)
.cmd_phase:
    cmp $4, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    mov %rax, %r12
    mov 24(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    test %rax, %rax; jz exit_fail
    mov %rax, %rcx
    mov %r12, %rax
    shl $10, %rax
    xor %edx, %edx
    div %rcx
    mov %rax, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_ev:       .asciz "easing-valid"
s_unit:     .asciz "unit"
s_den:      .asciz "den"
s_phase:    .asciz "phase"
s_linear:   .asciz "linear"
s_smooth:   .asciz "smooth"
s_true:     .asciz "true\n"
s_false:    .asciz "false\n"
s_nl:       .asciz "\n"
s_unit_out: .asciz "1024\n"
s_den_out:  .asciz "1073741824\n"
s_info_out: .asciz "gs_native_motion cmds=info,easing-valid,unit,den,phase\n"
s_unknown:  .asciz "error: unknown command\n"
