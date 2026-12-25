.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_checkpoint_query <field-types|check-field-type <t>|commit-name <n>>\n"
s_err_cmd:    .asciz "unknown-command\n"
s_err_num:    .asciz "invalid-commit-number\n"

c_ftypes:     .asciz "field-types"
c_check_ft:   .asciz "check-field-type"
c_commit:     .asciz "commit-name"

v_ftypes:     .asciz "ints\nseq(text)\n"
v_one:        .asciz "1\n"
v_zero:       .asciz "0\n"
v_suffix:     .asciz ".json\n"

t_ints:       .asciz "ints"
t_seq_text:   .asciz "seq(text)"

.section .bss
out_buf: .space 32

.section .text

print_fd:
    push rbx
    push r12
    mov rbx, rdi
    mov r12, rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    mov rdi, rbx
    mov rsi, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

gs_cstr_eq:
.eq_l:
    mov al, [rdi]
    mov cl, [rsi]
    cmp al, cl
    jne .eq_no
    test al, al
    jz .eq_yes
    inc rdi
    inc rsi
    jmp .eq_l
.eq_yes:
    mov eax, 1
    ret
.eq_no:
    xor eax, eax
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_ftypes]
    call gs_cstr_eq
    test rax, rax
    jnz .do_ftypes

    mov rdi, r14
    lea rsi, [rip + c_check_ft]
    call gs_cstr_eq
    test rax, rax
    jnz .do_check_ft

    mov rdi, r14
    lea rsi, [rip + c_commit]
    call gs_cstr_eq
    test rax, rax
    jnz .do_commit

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_ftypes:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_ftypes]
    jmp .ok_print

.do_check_ft:
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]

    mov rdi, r15
    lea rsi, [rip + t_ints]
    call gs_cstr_eq
    test rax, rax
    jnz .print_one

    mov rdi, r15
    lea rsi, [rip + t_seq_text]
    call gs_cstr_eq
    test rax, rax
    jnz .print_one

    lea rsi, [rip + v_zero]
    jmp .ok_print

.do_commit:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call gs_cstr_len
    mov rcx, rax          # len
    test rcx, rcx
    jz .bad_num
    cmp rcx, 16
    ja .bad_num

    # Validate all chars are ASCII digits '0'..'9'
    mov rsi, [r13 + 16]
    xor r8d, r8d
.dig_loop:
    cmp r8, rcx
    jae .dig_ok
    movzx eax, byte ptr [rsi + r8]
    cmp al, '0'
    jb .bad_num
    cmp al, '9'
    ja .bad_num
    inc r8
    jmp .dig_loop

.dig_ok:
    # Fill 16 bytes with '0'
    lea rdi, [rip + out_buf]
    mov r8d, 16
.zero_fill:
    dec r8d
    mov byte ptr [rdi + r8], '0'
    jnz .zero_fill

    # Copy digits right-aligned at offset (16 - len)
    mov r9d, 16
    sub r9, rcx
    xor r8d, r8d
.copy_dig:
    cmp r8, rcx
    jae .copy_suf
    mov al, [rsi + r8]
    mov [rdi + r9], al
    inc r8
    inc r9
    jmp .copy_dig

.copy_suf:
    # Append ".json\n\0" (7 bytes)
    lea rsi, [rip + v_suffix]
    mov r8d, 16
    xor ecx, ecx
.suf_l:
    mov al, [rsi + rcx]
    mov [rdi + r8], al
    inc rcx
    inc r8
    test al, al
    jnz .suf_l

    mov rsi, rdi
    jmp .ok_print

.bad_num:
    mov edi, 2
    lea rsi, [rip + s_err_num]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.print_one:
    lea rsi, [rip + v_one]

.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
