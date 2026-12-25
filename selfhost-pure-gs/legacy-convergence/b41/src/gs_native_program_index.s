.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_program_index.s
# Zero-libc x86-64 port of hash/batch validation rules from src/native-program-index.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

parse_u64:
    xor %rax, %rax; xor %rdx, %rdx
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pi_pu_f
.pi_pu_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pi_pu_o
    cmp $'0', %cl; jb .pi_pu_f; cmp $'9', %cl; ja .pi_pu_f
    sub $'0', %cl
    mov %rax, %r8; movabs $100000000000000000, %r9; cmp %r9, %r8; ja .pi_pu_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .pi_pu_l
.pi_pu_o: mov $1, %edx; ret
.pi_pu_f: xor %eax, %eax; xor %edx, %edx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_cfg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cfg
    mov %r15, %rdi; lea s_hex(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_hex
    mov %r15, %rdi; lea s_cb(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cb
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_cfg:  mov $1, %edi; lea s_cfg_out(%rip), %rsi; call write_cstr; jmp exit_ok

# is-hex64 <str> -> 1 if exactly 64 chars in [0-9a-f], else 0
.cmd_hex:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    xor %ecx, %ecx
.hx_l:
    movzbl (%r12, %rcx, 1), %eax
    test %al, %al; jz .hx_done
    cmp $64, %rcx; jge .hx_0
    cmp $'0', %al; jb .hx_0
    cmp $'9', %al; jbe .hx_ok
    cmp $'a', %al; jb .hx_0
    cmp $'f', %al; jbe .hx_ok
    jmp .hx_0
.hx_ok: inc %rcx; jmp .hx_l
.hx_done:
    cmp $64, %rcx; jne .hx_0
    mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok
.hx_0:
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok

# check-batch <n> -> ok if n <= 262144, overflow (rc=1) otherwise
.cmd_cb:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    cmp $262144, %rax; ja .cb_ovf
    mov $1, %edi; lea s_ok(%rip), %rsi; call write_cstr; jmp exit_ok
.cb_ovf:
    mov $1, %edi; lea s_ovf(%rip), %rsi; call write_cstr; jmp exit_fail

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_cfg:      .asciz "config"
s_hex:      .asciz "is-hex64"
s_cb:       .asciz "check-batch"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_ok:       .asciz "ok\n"
s_ovf:      .asciz "overflow\n"
s_cfg_out:  .asciz "hash_bytes=32 shared_batch_limit=262144 max_request_bits=18\n"
s_info_out: .asciz "gs_native_program_index cmds=info,config,is-hex64,check-batch\n"
s_unknown:  .asciz "error: unknown command\n"
