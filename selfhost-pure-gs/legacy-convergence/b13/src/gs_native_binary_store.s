.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_binary_store <is-digest <v>|is-size <v>>\n"
s_err_cmd:    .asciz "unknown-command\n"

c_digest:     .asciz "is-digest"
c_size:       .asciz "is-size"

v_one:        .asciz "1\n"
v_zero:       .asciz "0\n"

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

is_hex64:
    xor ecx, ecx
.h_loop:
    movzx eax, byte ptr [rdi + rcx]
    test al, al
    jz .h_end
    cmp ecx, 64
    jae .h_no
    cmp al, '0'
    jb .h_no
    cmp al, '9'
    jbe .h_next
    cmp al, 'a'
    jb .h_no
    cmp al, 'f'
    ja .h_no
.h_next:
    inc ecx
    jmp .h_loop
.h_end:
    cmp ecx, 64
    jne .h_no
    mov eax, 1
    ret
.h_no:
    xor eax, eax
    ret

# Matches /^(0|[1-9][0-9]*)$/
is_size:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .sz_no
    cmp al, '0'
    jne .sz_nz
    cmp byte ptr [rdi + 1], 0
    je .sz_yes
    jmp .sz_no
.sz_nz:
    cmp al, '1'
    jb .sz_no
    cmp al, '9'
    ja .sz_no
.sz_rest:
    inc rdi
    movzx eax, byte ptr [rdi]
    test al, al
    jz .sz_yes
    cmp al, '0'
    jb .sz_no
    cmp al, '9'
    ja .sz_no
    jmp .sz_rest
.sz_yes:
    mov eax, 1
    ret
.sz_no:
    xor eax, eax
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 3
    jne .usage

    mov r14, [r13 + 8]
    mov r15, [r13 + 16]

    mov rdi, r14
    lea rsi, [rip + c_digest]
    call gs_cstr_eq
    test rax, rax
    jnz .do_digest

    mov rdi, r14
    lea rsi, [rip + c_size]
    call gs_cstr_eq
    test rax, rax
    jnz .do_size

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_digest:
    mov rdi, r15
    call is_hex64
    jmp .done_bool

.do_size:
    mov rdi, r15
    call is_size

.done_bool:
    test rax, rax
    jnz .print_one
    lea rsi, [rip + v_zero]
    jmp .ok_print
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
