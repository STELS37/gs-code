.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_raster.s
# Zero-libc x86-64 port of constants & integer rounding from src/native-raster.mjs
# Q=256, H=128, C=64, TILE=32, rasterPNGWorkspaceBytes=8192
# sampleStart(x) = ceilDiv(x - 64, 128)
# divRound(n, d) = floor((n + d/2) / d)  (d > 0)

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
    mov %rax, %r8; movabs $100000000000000000, %r9; cmp %r9, %r8; ja .pi_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .pi_l
.pi_ok:
    test %r10d, %r10d; jz .pi_pos
    neg %rax
.pi_pos:
    mov $1, %edx; ret
.pi_f:
    xor %eax, %eax; xor %edx, %edx; ret

write_i64:
    push %rbx
    mov %rdi, %rax
    lea buf+31(%rip), %rsi
    movb $0, (%rsi)
    xor %ebx, %ebx
    test %rax, %rax
    jns .wi_abs
    mov $1, %ebx
    neg %rax
.wi_abs:
    mov $10, %ecx
    test %rax, %rax; jnz .wi_l
    dec %rsi; movb $'0', (%rsi); jmp .wi_sign
.wi_l:
    test %rax, %rax; jz .wi_sign
    xor %edx, %edx; div %rcx; add $'0', %dl; dec %rsi; mov %dl, (%rsi); jmp .wi_l
.wi_sign:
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
    mov %r15, %rdi; lea s_cfg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cfg
    mov %r15, %rdi; lea s_ss(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ss
    mov %r15, %rdi; lea s_dr(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_dr
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_cfg:  mov $1, %edi; lea s_cfg_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_ss:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_i64; test %edx, %edx; jz exit_fail
    sub $64, %rax
    test %rax, %rax
    js .ss_neg
    add $127, %rax
    cqo
    mov $128, %rcx
    idiv %rcx
    mov %rax, %rdi; call write_i64; jmp exit_ok
.ss_neg:
    cqo
    mov $128, %rcx
    idiv %rcx
    mov %rax, %rdi; call write_i64; jmp exit_ok

.cmd_dr:
    cmp $4, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_i64; test %edx, %edx; jz exit_fail
    mov %rax, %r12
    mov 24(%r14), %rdi; call parse_i64; test %edx, %edx; jz exit_fail
    cmp $0, %rax; jle exit_fail
    mov %rax, %rcx
    mov %rax, %r8; shr $1, %r8
    mov %r12, %rax; add %r8, %rax
    cqo; idiv %rcx
    test %rdx, %rdx; jns .dr_done
    dec %rax
.dr_done:
    mov %rax, %rdi; call write_i64; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_cfg:      .asciz "config"
s_ss:       .asciz "sample-start"
s_dr:       .asciz "div-round"
s_nl:       .asciz "\n"
s_cfg_out:  .asciz "q=256 h=128 c=64 tile=32 png_workspace_bytes=8192\n"
s_info_out: .asciz "gs_native_raster cmds=info,config,sample-start,div-round\n"
s_unknown:  .asciz "error: unknown command\n"

.bss
.lcomm buf, 32
