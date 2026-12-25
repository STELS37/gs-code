.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_persistent_sequence.s
# Zero-libc x86-64 port of AVL block/threshold & wide-byte rules from src/native-persistent-sequence.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

parse_u64:
    xor %rax, %rax; xor %rdx, %rdx
    movzbl (%rdi), %ecx; test %cl, %cl; jz .ps_pu_f
.ps_pu_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .ps_pu_o
    cmp $'0', %cl; jb .ps_pu_f; cmp $'9', %cl; ja .ps_pu_f
    sub $'0', %cl
    mov %rax, %r8; movabs $100000000000000000, %r9; cmp %r9, %r8; ja .ps_pu_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .ps_pu_l
.ps_pu_o: mov $1, %edx; ret
.ps_pu_f: xor %eax, %eax; xor %edx, %edx; ret


# Write unsigned 64-bit integer in %rdi to fd 1 (no trailing newline)
write_u64:
    push %rbx
    mov %rdi, %rax
    lea buf+31(%rip), %rsi
    movb $0, (%rsi)
    mov $10, %ecx
    test %rax, %rax
    jnz .wu_l
    dec %rsi
    movb $'0', (%rsi)
    jmp .wu_w
.wu_l:
    test %rax, %rax
    jz .wu_w
    xor %edx, %edx
    div %rcx
    add $'0', %dl
    dec %rsi
    mov %dl, (%rsi)
    jmp .wu_l
.wu_w:
    lea buf+31(%rip), %rdx
    sub %rsi, %rdx
    mov $1, %edi
    call gs_sys_write_all
    pop %rbx
    ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_cfg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cfg
    mov %r15, %rdi; lea s_sb(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_sb
    mov %r15, %rdi; lea s_s32b(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_s32b
    mov %r15, %rdi; lea s_wb(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_wb
    mov %r15, %rdi; lea s_cl(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cl
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_cfg:  mov $1, %edi; lea s_cfg_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_sb:   mov $1, %edi; lea s_sb_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_s32b: mov $1, %edi; lea s_s32b_out(%rip), %rsi; call write_cstr; jmp exit_ok

# wide-bytes <u64> -> 24 + ceil(bit_length(v)/8) (note: for 0 JS "0".toString(2).length=1 -> ceil(1/8)=1 -> 25)
.cmd_wb:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    test %rax, %rax
    jz .wb_zero
    bsr %rax, %rcx
    inc %rcx
    add $7, %rcx
    shr $3, %rcx
    add $24, %rcx
    jmp .wb_out
.wb_zero:
    mov $25, %rcx
.wb_out:
    mov %rcx, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    jmp exit_ok

# check-len <n> -> ok if n <= 4294967295, fail otherwise
.cmd_cl:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    mov $4294967295, %rcx; cmp %rcx, %rax; ja .cl_err
    mov $1, %edi; lea s_ok(%rip), %rsi; call write_cstr; jmp exit_ok
.cl_err:
    mov $1, %edi; lea s_ovf(%rip), %rsi; call write_cstr; jmp exit_fail

.section .bss
buf: .skip 64

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_cfg:      .asciz "config"
s_sb:       .asciz "safe-bounds"
s_s32b:     .asciz "s32-bounds"
s_wb:       .asciz "wide-bytes"
s_cl:       .asciz "check-len"
s_nl:       .asciz "\n"
s_ok:       .asciz "ok\n"
s_ovf:      .asciz "overflow\n"
s_cfg_out:  .asciz "block=128 threshold=1024 packed_threshold=32 max_len=4294967295\n"
s_sb_out:   .asciz "-9007199254740991 9007199254740991\n"
s_s32b_out: .asciz "-2147483648 2147483647\n"
s_info_out: .asciz "gs_native_persistent_sequence cmds=info,config,safe-bounds,s32-bounds,wide-bytes,check-len\n"
s_unknown:  .asciz "error: unknown command\n"
