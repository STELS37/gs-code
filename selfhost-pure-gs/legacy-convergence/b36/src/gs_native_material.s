.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_material.s
# Zero-libc x86-64 port of core validators & math from src/native-material.mjs

write_cstr:
    push %rbx
    push %r12
    mov %edi, %ebx
    mov %rsi, %r12
    mov %r12, %rdi
    call gs_cstr_len
    mov %ebx, %edi
    mov %r12, %rsi
    mov %rax, %rdx
    call gs_sys_write_all
    pop %r12
    pop %rbx
    ret

write_u64:
    push %rbx
    sub $32, %rsp
    mov %rdi, %rax
    lea 31(%rsp), %rbx
    movb $0, (%rbx)
    mov $10, %rcx
    test %rax, %rax
    jnz .mat_wu_loop
    dec %rbx
    movb $'0', (%rbx)
    jmp .mat_wu_emit
.mat_wu_loop:
    test %rax, %rax
    jz .mat_wu_emit
    xor %edx, %edx
    div %rcx
    add $'0', %dl
    dec %rbx
    mov %dl, (%rbx)
    jmp .mat_wu_loop
.mat_wu_emit:
    mov $1, %edi
    mov %rbx, %rsi
    lea 31(%rsp), %rdx
    sub %rbx, %rdx
    call gs_sys_write_all
    add $32, %rsp
    pop %rbx
    ret

parse_u64:
    xor %rax, %rax
    xor %rdx, %rdx
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .mat_pu_fail
.mat_pu_loop:
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .mat_pu_ok
    cmp $'0', %cl
    jb .mat_pu_fail
    cmp $'9', %cl
    ja .mat_pu_fail
    sub $'0', %cl
    mov %rax, %r8
    movabs $100000000000000000, %r9
    cmp %r9, %r8
    ja .mat_pu_fail
    imul $10, %rax, %rax
    movzbl %cl, %ecx
    add %rcx, %rax
    inc %rdi
    jmp .mat_pu_loop
.mat_pu_ok:
    mov $1, %edx
    ret
.mat_pu_fail:
    xor %eax, %eax
    xor %edx, %edx
    ret

# Parse single hex digit in %al -> %eax = 0..15, %edx = 1 ok / 0 fail
hex_nibble:
    cmp $'0', %al
    jb .hn_fail
    cmp $'9', %al
    jbe .hn_dig
    cmp $'a', %al
    jb .hn_up
    cmp $'f', %al
    jbe .hn_lo
    jmp .hn_fail
.hn_up:
    cmp $'A', %al
    jb .hn_fail
    cmp $'F', %al
    ja .hn_fail
    sub $'A', %al
    add $10, %al
    movzbl %al, %eax
    mov $1, %edx
    ret
.hn_lo:
    sub $'a', %al
    add $10, %al
    movzbl %al, %eax
    mov $1, %edx
    ret
.hn_dig:
    sub $'0', %al
    movzbl %al, %eax
    mov $1, %edx
    ret
.hn_fail:
    xor %eax, %eax
    xor %edx, %edx
    ret

# Validate & parse #RRGGBB in %rdi -> %eax = (0xff000000 | r | g<<8 | b<<16), %edx = 1/0
parse_rgb:
    push %rbx
    push %r12
    push %r13
    mov %rdi, %rbx
    movzbl (%rbx), %eax
    cmp $'#', %al
    jne .pr_fail
    xor %r12d, %r12d     # byte accumulator
    mov $1, %r13d        # index 1..6
    mov $0xff000000, %r8d
.pr_pair:
    movzbl (%rbx,%r13,1), %eax
    test %al, %al
    jz .pr_fail
    call hex_nibble
    test %edx, %edx
    jz .pr_fail
    shl $4, %eax
    mov %eax, %r9d
    inc %r13d
    movzbl (%rbx,%r13,1), %eax
    test %al, %al
    jz .pr_fail
    call hex_nibble
    test %edx, %edx
    jz .pr_fail
    or %eax, %r9d
    # shift into r(0), g(8), b(16)
    cmp $2, %r13d
    je .pr_r
    cmp $4, %r13d
    je .pr_g
    shl $16, %r9d
    jmp .pr_or
.pr_g:
    shl $8, %r9d
.pr_r:
.pr_or:
    or %r9d, %r8d
    inc %r13d
    cmp $7, %r13d
    jb .pr_pair
    movzbl (%rbx,%r13,1), %eax
    test %al, %al
    jnz .pr_fail
    mov %r8d, %eax
    mov $1, %edx
    pop %r13
    pop %r12
    pop %rbx
    ret
.pr_fail:
    xor %eax, %eax
    xor %edx, %edx
    pop %r13
    pop %r12
    pop %rbx
    ret

exit_ok:
    xor %edi, %edi
    mov $60, %eax
    syscall

exit_fail:
    mov $1, %edi
    mov $60, %eax
    syscall

print_true:
    mov $1, %edi
    lea s_true(%rip), %rsi
    call write_cstr
    jmp exit_ok

print_false:
    mov $1, %edi
    lea s_false(%rip), %rsi
    call write_cstr
    jmp exit_ok

_start:
    mov (%rsp), %r13
    lea 8(%rsp), %r14

    cmp $2, %r13
    jl .cmd_info

    mov 8(%r14), %r15

    mov %r15, %rdi
    lea s_info(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_help(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_grad_slot(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_grad_slot

    mov %r15, %rdi
    lea s_mat_slot(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_mat_slot

    mov %r15, %rdi
    lea s_rgb_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_rgb_valid

    mov %r15, %rdi
    lea s_rgb_word(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_rgb_word

    mov %r15, %rdi
    lea s_tr_range(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_tr_range

    mov $2, %edi
    lea s_unknown(%rip), %rsi
    call write_cstr
    jmp exit_fail

.cmd_info:
    mov $1, %edi
    lea s_info_out(%rip), %rsi
    call write_cstr
    jmp exit_ok

.cmd_grad_slot:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %r12
    mov %r12, %rdi
    lea s_gx1(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    mov %r12, %rdi
    lea s_gy1(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    mov %r12, %rdi
    lea s_gx2(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    mov %r12, %rdi
    lea s_gy2(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    jmp print_false

.cmd_mat_slot:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %r12
    mov %r12, %rdi
    lea s_opacity(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    jmp .cmd_grad_slot

.cmd_rgb_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_rgb
    test %edx, %edx
    jz print_false
    jmp print_true

.cmd_rgb_word:
    cmp $3, %r13
    jne exit_fail
    mov 16(%r14), %rdi
    call parse_rgb
    test %edx, %edx
    jz exit_fail
    mov %eax, %edi
    call write_u64
    mov $1, %edi
    lea s_nl(%rip), %rsi
    call write_cstr
    jmp exit_ok

# transfer-range [a1 a2 ...]: range=255; for a: range=ceil(range*(255-a)/255)
.cmd_tr_range:
    mov $255, %r12
    mov $2, %rbx
.tr_loop:
    cmp %r13, %rbx
    jae .tr_done
    mov (%r14,%rbx,8), %rdi
    call parse_u64
    test %rdx, %rdx
    jz exit_fail
    cmp $255, %rax
    ja exit_fail
    mov $255, %rcx
    sub %rax, %rcx
    imul %rcx, %r12
    add $254, %r12
    mov %r12, %rax
    xor %edx, %edx
    mov $255, %rcx
    div %rcx
    mov %rax, %r12
    inc %rbx
    jmp .tr_loop
.tr_done:
    mov %r12, %rdi
    call write_u64
    mov $1, %edi
    lea s_nl(%rip), %rsi
    call write_cstr
    jmp exit_ok

.section .rodata
s_info:      .asciz "info"
s_help:      .asciz "--help"
s_grad_slot: .asciz "gradient-slot"
s_mat_slot:  .asciz "material-slot"
s_rgb_valid: .asciz "rgb-valid"
s_rgb_word:  .asciz "rgb-word"
s_tr_range:  .asciz "transfer-range"
s_gx1:       .asciz "gx1"
s_gy1:       .asciz "gy1"
s_gx2:       .asciz "gx2"
s_gy2:       .asciz "gy2"
s_opacity:   .asciz "opacity"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"
s_nl:        .asciz "\n"
s_info_out:  .asciz "gs_native_material cmds=info,gradient-slot,material-slot,rgb-valid,rgb-word,transfer-range\n"
s_unknown:   .asciz "error: unknown command\n"
