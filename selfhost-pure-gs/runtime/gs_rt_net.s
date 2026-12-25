.intel_syntax noprefix
.text

# Zero-libc x86-64 Linux Networking & Multiplexing Syscall Primitives
# SysV AMD64 ABI: args in rdi, rsi, rdx, rcx, r8, r9; return in rax (negative = -errno)

.global gs_sys_socket
.global gs_sys_connect
.global gs_sys_bind
.global gs_sys_listen
.global gs_sys_accept4
.global gs_sys_sendto
.global gs_sys_recvfrom
.global gs_sys_setsockopt
.global gs_sys_getsockopt
.global gs_sys_getsockname
.global gs_sys_shutdown
.global gs_sys_poll
.global gs_sys_epoll_create1
.global gs_sys_epoll_ctl
.global gs_sys_epoll_wait

# int64_t gs_sys_socket(int64_t domain, int64_t type, int64_t protocol)
gs_sys_socket:
    mov eax, 41             # SYS_socket
    syscall
    ret

# int64_t gs_sys_connect(int64_t fd, const void *addr, uint64_t addrlen)
gs_sys_connect:
    mov eax, 42             # SYS_connect
    syscall
    ret

# int64_t gs_sys_sendto(int64_t fd, const void *buf, uint64_t len, int64_t flags, const void *dest, uint64_t addrlen)
gs_sys_sendto:
    mov r10, rcx            # flags
    mov eax, 44             # SYS_sendto
    syscall
    ret

# int64_t gs_sys_recvfrom(int64_t fd, void *buf, uint64_t len, int64_t flags, void *src, uint32_t *addrlen)
gs_sys_recvfrom:
    mov r10, rcx            # flags
    mov eax, 45             # SYS_recvfrom
    syscall
    ret

# int64_t gs_sys_shutdown(int64_t fd, int64_t how)
gs_sys_shutdown:
    mov eax, 48             # SYS_shutdown
    syscall
    ret

# int64_t gs_sys_bind(int64_t fd, const void *addr, uint64_t addrlen)
gs_sys_bind:
    mov eax, 49             # SYS_bind
    syscall
    ret

# int64_t gs_sys_listen(int64_t fd, int64_t backlog)
gs_sys_listen:
    mov eax, 50             # SYS_listen
    syscall
    ret

# int64_t gs_sys_setsockopt(int64_t fd, int64_t level, int64_t optname, const void *optval, uint64_t optlen)
gs_sys_setsockopt:
    mov r10, rcx            # optval
    mov eax, 54             # SYS_setsockopt
    syscall
    ret

# int64_t gs_sys_accept4(int64_t fd, void *addr, uint32_t *addrlen, int64_t flags)
gs_sys_accept4:
    mov r10, rcx            # flags
    mov eax, 288            # SYS_accept4
    syscall
    ret

# int64_t gs_sys_poll(struct pollfd *fds, uint64_t nfds, int64_t timeout_ms)
gs_sys_poll:
    mov eax, 7              # SYS_poll
    syscall
    ret

# int64_t gs_sys_epoll_create1(int64_t flags)
gs_sys_epoll_create1:
    mov eax, 291            # SYS_epoll_create1
    syscall
    ret

# int64_t gs_sys_epoll_ctl(int64_t epfd, int64_t op, int64_t fd, void *event)
gs_sys_epoll_ctl:
    mov r10, rcx            # event
    mov eax, 233            # SYS_epoll_ctl
    syscall
    ret

# int64_t gs_sys_epoll_wait(int64_t epfd, void *events, int64_t maxevents, int64_t timeout_ms)
gs_sys_epoll_wait:
    mov r10, rcx            # timeout_ms
    mov eax, 232            # SYS_epoll_wait
    syscall
    ret

# int64_t gs_sys_getsockopt(int64_t fd, int64_t level, int64_t optname, void *optval, uint32_t *optlen)
gs_sys_getsockopt:
    mov r10, rcx            # optval -> r10
    mov eax, 55             # SYS_getsockopt
    syscall
    ret

# int64_t gs_sys_getsockname(int64_t fd, void *addr, uint32_t *addrlen)
gs_sys_getsockname:
    mov eax, 51             # SYS_getsockname
    syscall
    ret
