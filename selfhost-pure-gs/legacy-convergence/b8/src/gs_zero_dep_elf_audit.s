.intel_syntax noprefix
.global _start

.section .rodata
s_usage:    .asciz "USAGE: gs_zero_dep_elf_audit <elf-path>\n"
s_ok:       .asciz "OK\n"
s_err_open: .asciz "open-error\n"
s_err_elf:  .asciz "not-an-elf\n"
s_err_cls:  .asciz "not-elf64-le\n"
s_err_type: .asciz "not-et-exec\n"
s_err_intp: .asciz "has-interp\n"
s_err_dyn:  .asciz "has-dynamic\n"
s_err_ph:   .asciz "bad-phdr\n"

.section .bss
hdr_buf: .space 64
ph_buf:  .space 1024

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

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jne .usage

    # open(path, O_RDONLY=0, 0) via syscall 2
    mov eax, 2
    mov rdi, [r13 + 8]
    xor esi, esi
    xor edx, edx
    syscall
    test rax, rax
    js .fail_open
    mov r14, rax       # fd

    # read 64-byte ELF header via syscall 0
    xor eax, eax
    mov rdi, r14
    lea rsi, [rip + hdr_buf]
    mov edx, 64
    syscall
    cmp rax, 64
    jne .fail_elf_close

    lea rbx, [rip + hdr_buf]
    # Magic 7f 45 4c 46
    cmp dword ptr [rbx], 0x464c457f
    jne .fail_elf_close

    # ELFCLASS64=2, ELFDATA2LSB=1
    cmp byte ptr [rbx + 4], 2
    jne .fail_cls_close
    cmp byte ptr [rbx + 5], 1
    jne .fail_cls_close

    # e_type == ET_EXEC (2)
    cmp word ptr [rbx + 16], 2
    jne .fail_type_close

    # e_phoff (u64 @ +32), e_phentsize (u16 @ +54), e_phnum (u16 @ +56)
    mov r15, [rbx + 32]
    movzx r12d, word ptr [rbx + 54]
    movzx r13d, word ptr [rbx + 56]
    cmp r12d, 56
    jb .fail_ph_close
    cmp r13d, 16
    ja .fail_ph_close
    imul r12d, r13d    # total ph bytes
    cmp r12d, 1024
    ja .fail_ph_close

    # pread(fd, ph_buf, total, e_phoff) via syscall 17
    mov eax, 17
    mov rdi, r14
    lea rsi, [rip + ph_buf]
    mov edx, r12d
    mov r10, r15
    syscall
    cmp rax, r12
    jne .fail_ph_close

    # close(fd) via syscall 3
    mov eax, 3
    mov rdi, r14
    syscall

    # Scan program headers
    lea rbx, [rip + ph_buf]
    movzx r12d, word ptr [rip + hdr_buf + 54]
    xor ecx, ecx
.ph_loop:
    cmp ecx, r13d
    jge .all_ok
    mov eax, dword ptr [rbx]
    cmp eax, 3         # PT_INTERP
    je .fail_intp
    cmp eax, 2         # PT_DYNAMIC
    je .fail_dyn
    add rbx, r12
    inc ecx
    jmp .ph_loop

.all_ok:
    mov edi, 1
    lea rsi, [rip + s_ok]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.fail_open:
    lea rsi, [rip + s_err_open]
    jmp .fail1
.fail_elf_close:
    mov eax, 3
    mov rdi, r14
    syscall
    lea rsi, [rip + s_err_elf]
    jmp .fail1
.fail_cls_close:
    mov eax, 3
    mov rdi, r14
    syscall
    lea rsi, [rip + s_err_cls]
    jmp .fail1
.fail_type_close:
    mov eax, 3
    mov rdi, r14
    syscall
    lea rsi, [rip + s_err_type]
    jmp .fail1
.fail_ph_close:
    mov eax, 3
    mov rdi, r14
    syscall
    lea rsi, [rip + s_err_ph]
    jmp .fail1
.fail_intp:
    lea rsi, [rip + s_err_intp]
    jmp .fail1
.fail_dyn:
    lea rsi, [rip + s_err_dyn]
.fail1:
    mov edi, 2
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
