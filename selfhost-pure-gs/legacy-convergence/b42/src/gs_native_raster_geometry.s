.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_raster_geometry.s
# Zero-libc x86-64 port of workspace layout & i24 coordinate bias from src/native-raster-geometry.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

# Parse signed 64-bit integer -> %rax value, %edx ok (1/0)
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

write_u64:
    push %rbx
    mov %rdi, %rax
    lea buf+31(%rip), %rsi
    movb $0, (%rsi)
    mov $10, %ecx
    test %rax, %rax; jnz .wu_l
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
    mov %r15, %rdi; lea s_cfg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cfg
    mov %r15, %rdi; lea s_enc(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_enc
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_cfg:  mov $1, %edi; lea s_cfg_out(%rip), %rsi; call write_cstr; jmp exit_ok

# encode-coord <i24> -> n + 8388608 if -8388608 <= n <= 8388607, else fail (rc=1)
.cmd_enc:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_i64; test %rdx, %rdx; jz exit_fail
    cmp $-8388608, %rax; jl exit_fail
    cmp $8388607, %rax; jg exit_fail
    add $8388608, %rax
    mov %rax, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    jmp exit_ok

.section .bss
buf: .skip 64

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_cfg:      .asciz "config"
s_enc:      .asciz "encode-coord"
s_nl:       .asciz "\n"
s_cfg_out:  .asciz "workspace_bytes=18434 capacity=5121 edge_capacity=4096 edge_offset=10242\n"
s_info_out: .asciz "gs_native_raster_geometry cmds=info,config,encode-coord\n"
s_unknown:  .asciz "error: unknown command\n"
