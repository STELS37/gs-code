.intel_syntax noprefix
.global _start

.section .rodata
s_usage:        .asciz "USAGE: gs_coverage_catalog <input-schema|output-schema|receipt-keys|test-keys|file-keys>\n"
s_err_cmd:      .asciz "unknown-command\n"

c_in_schema:    .asciz "input-schema"
c_out_schema:   .asciz "output-schema"
c_rec_keys:     .asciz "receipt-keys"
c_test_keys:    .asciz "test-keys"
c_file_keys:    .asciz "file-keys"

v_in_schema:    .asciz "gs-code/test-coverage-v1\n"
v_out_schema:   .asciz "gs-code/test-catalog-v1\n"
v_rec_keys:     .asciz "schema\nsnapshotHash\ntests\n"
v_test_keys:    .asciz "id\nfiles\n"
v_file_keys:    .asciz "file\nhash\nlines\n"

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
    jne .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_in_schema]
    call gs_cstr_eq
    test rax, rax
    jnz .do_in

    mov rdi, r14
    lea rsi, [rip + c_out_schema]
    call gs_cstr_eq
    test rax, rax
    jnz .do_out

    mov rdi, r14
    lea rsi, [rip + c_rec_keys]
    call gs_cstr_eq
    test rax, rax
    jnz .do_rec

    mov rdi, r14
    lea rsi, [rip + c_test_keys]
    call gs_cstr_eq
    test rax, rax
    jnz .do_test

    mov rdi, r14
    lea rsi, [rip + c_file_keys]
    call gs_cstr_eq
    test rax, rax
    jnz .do_file

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_in:
    lea rsi, [rip + v_in_schema]
    jmp .ok_print
.do_out:
    lea rsi, [rip + v_out_schema]
    jmp .ok_print
.do_rec:
    lea rsi, [rip + v_rec_keys]
    jmp .ok_print
.do_test:
    lea rsi, [rip + v_test_keys]
    jmp .ok_print
.do_file:
    lea rsi, [rip + v_file_keys]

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
