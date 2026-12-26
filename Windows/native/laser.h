#pragma once
#include <algorithm>
#include <cerrno>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cwchar>
#include <mutex>

inline bool restoreScheme() {
    return SystemParametersInfo(SPI_SETCURSORS, 0, nullptr, 0) != FALSE;
}

struct ScopedHandle {
    HANDLE h = nullptr;
    ScopedHandle() = default;
    explicit ScopedHandle(HANDLE handle) : h(handle) {}
    ScopedHandle(const ScopedHandle&) = delete;
    ScopedHandle& operator=(const ScopedHandle&) = delete;
    void reset(HANDLE next = nullptr) {
        if (h && h != INVALID_HANDLE_VALUE) CloseHandle(h);
        h = next;
    }
    ~ScopedHandle() { reset(); }
};

inline bool parseHandleArg(const wchar_t* s, HANDLE& out) {
    if (!s || !*s) return false;
    wchar_t c = s[0];
    bool isHexStart = (c >= L'0' && c <= L'9') ||
                      (c >= L'a' && c <= L'f') ||
                      (c >= L'A' && c <= L'F');
    if (!isHexStart) return false;
    errno = 0;
    wchar_t* end = nullptr;
    unsigned long long val = std::wcstoull(s, &end, 16);
    if (errno != 0 || end == s || *end != L'\0' || val == 0) return false;
    HANDLE h = reinterpret_cast<HANDLE>(static_cast<uintptr_t>(val));
    if (!h || h == INVALID_HANDLE_VALUE) return false;
    out = h;
    return true;
}

// Inherit handles rather than re-opening by PID. Even if the parent has
// already crashed when the guard starts, its process object remains valid.
// Accepts 2 handle args (legacy: parent active) or 3 (parent active ready).
inline int guardMain(int argc, wchar_t** argv) {
    if (!argv || (argc != 4 && argc != 5)) return 1;
    HANDLE rawParent = nullptr, rawActive = nullptr, rawReady = nullptr;
    if (!parseHandleArg(argv[2], rawParent)) return 1;
    ScopedHandle parent(rawParent);
    if (!parseHandleArg(argv[3], rawActive)) return 1;
    ScopedHandle active(rawActive);
    ScopedHandle ready;
    if (argc == 5) {
        if (!parseHandleArg(argv[4], rawReady)) return 1;
        ready.reset(rawReady);
    }

    // Win32 nested job semantics (Microsoft Learn):
    // - IsProcessInJob(GetCurrentProcess(), nullptr, &inJob) reports whether
    //   the process belongs to ANY job in its ancestor chain.
    // - QueryInformationJobObject(nullptr, JobObjectExtendedLimitInformation, ...)
    //   queries ONLY the calling process's immediate (innermost) job; it does
    //   NOT aggregate JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE from outer ancestors.
    //   When CatCursor.exe runs under DshJobKeeper (0x2000) + libuv (0x3C00)
    //   and spawns --guard with CREATE_BREAKAWAY_FROM_JOB, --guard escapes
    //   0x3C00 and lands directly inside 0x2000 as its immediate job, so this
    //   query catches KILL_ON_JOB_CLOSE and exits 3 without signaling ready.
    //   Known Win32 limit: an outer KILL_ON_JOB_CLOSE wrapping an inner
    //   non-breakaway job without KILL_ON_JOB_CLOSE cannot be seen via NULL;
    //   real Windows telemetry should verify the 0x2000 + 0x3C00 hierarchy.
    BOOL inJob = FALSE;
    if (!IsProcessInJob(GetCurrentProcess(), nullptr, &inJob)) {
        return 3;
    }
    if (inJob != FALSE) {
        JOBOBJECT_EXTENDED_LIMIT_INFORMATION jinfo{};
        DWORD retLen = 0;
        BOOL qok = QueryInformationJobObject(
            nullptr,
            JobObjectExtendedLimitInformation,
            &jinfo,
            static_cast<DWORD>(sizeof(jinfo)),
            &retLen);
        if (qok == FALSE ||
            (jinfo.BasicLimitInformation.LimitFlags & JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE) != 0) {
            return 3;
        }
    }

    if (ready.h) {
        SetEvent(ready.h);
        ready.reset();
    }
    if (WaitForSingleObject(parent.h, INFINITE) == WAIT_OBJECT_0 &&
        WaitForSingleObject(active.h, 0) == WAIT_OBJECT_0) {
        restoreScheme();
    }
    return 0;
}

inline void paintDotPixels(DWORD* pixels, int n, bool hidden) {
    for (int y = 0; y < n; ++y) {
        for (int x = 0; x < n; ++x) {
            double r = std::hypot(static_cast<double>(x - n / 2), static_cast<double>(y - n / 2)) *
                       32.0 / static_cast<double>(n);
            int a = hidden ? 0 : (r <= 5.0 ? 255 : static_cast<int>(std::max(0.0, 12.0 - r) * 17.0));
            int w = (r < 1.1 || (r > 3.5 && r <= 5.0)) ? a : 0;
            pixels[y * n + x] =
                (static_cast<DWORD>(a) << 24) |
                (static_cast<DWORD>(a) << 16) |
                (static_cast<DWORD>(w) << 8) |
                static_cast<DWORD>(w);
        }
    }
}

// Click-through topmost layered red-dot overlay used when the process runs in
// a non-breakable KILL_ON_JOB_CLOSE Job Object. Destroyed automatically by
// win32k on TerminateJobObject so global system cursors are never left dirty.
struct DotOverlay {
    HWND hwnd = nullptr;
    HDC dc = nullptr;
    HBITMAP bmp = nullptr;
    HGDIOBJ oldBmp = nullptr;
    int size = 0;
    bool visible = false;
    POINT pos{0, 0};

    DotOverlay() = default;
    DotOverlay(const DotOverlay&) = delete;
    DotOverlay& operator=(const DotOverlay&) = delete;

    void init(HINSTANCE instance, const wchar_t* className) {
        size = GetSystemMetrics(SM_CXCURSOR);
        if (size <= 0) size = 32;
        BITMAPINFO bi{};
        bi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
        bi.bmiHeader.biWidth = size;
        bi.bmiHeader.biHeight = -size;
        bi.bmiHeader.biPlanes = 1;
        bi.bmiHeader.biBitCount = 32;
        bi.bmiHeader.biCompression = BI_RGB;
        void* data = nullptr;
        bmp = CreateDIBSection(nullptr, &bi, DIB_RGB_COLORS, &data, nullptr, 0);
        if (!bmp || !data) {
            destroy();
            check(false);
        }
        paintDotPixels(static_cast<DWORD*>(data), size, false);
        dc = CreateCompatibleDC(nullptr);
        if (!dc) {
            destroy();
            check(false);
        }
        oldBmp = SelectObject(dc, bmp);
        if (!oldBmp || oldBmp == HGDI_ERROR) {
            oldBmp = nullptr;
            destroy();
            check(false);
        }
        DWORD ex = WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TRANSPARENT |
                   WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
        hwnd = CreateWindowExW(ex, className, L"CatCursorDot", WS_POPUP,
                               0, 0, size, size, nullptr, nullptr, instance, nullptr);
        if (!hwnd) {
            destroy();
            check(false);
        }
    }

    void moveTo(POINT pt) {
        if (!hwnd || !dc || !bmp) return;
        POINT next{pt.x - size / 2, pt.y - size / 2};
        if (!visible) {
            SIZE sz{size, size};
            POINT src{0, 0};
            BLENDFUNCTION blend{AC_SRC_OVER, 0, 255, AC_SRC_ALPHA};
            if (!UpdateLayeredWindow(hwnd, nullptr, &next, &sz, dc, &src, 0, &blend, ULW_ALPHA)) {
                return;
            }
            SetWindowPos(hwnd, HWND_TOPMOST, next.x, next.y, 0, 0,
                         SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW);
            pos = next;
            visible = true;
        } else if (next.x != pos.x || next.y != pos.y) {
            SetWindowPos(hwnd, nullptr, next.x, next.y, 0, 0,
                         SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
            pos = next;
        }
    }

    void hide() {
        if (hwnd && visible) {
            ShowWindow(hwnd, SW_HIDE);
            visible = false;
        }
    }

    void destroy() {
        if (hwnd) {
            DestroyWindow(hwnd);
            hwnd = nullptr;
        }
        if (dc) {
            if (oldBmp) {
                SelectObject(dc, oldBmp);
                oldBmp = nullptr;
            }
            DeleteDC(dc);
            dc = nullptr;
        }
        if (bmp) {
            DeleteObject(bmp);
            bmp = nullptr;
        }
        size = 0;
        visible = false;
        pos = {0, 0};
    }

    ~DotOverlay() {
        destroy();
    }
};

struct Laser {
    std::mutex mu;
    HANDLE active = nullptr, guard = nullptr;
    HCURSOR dot = nullptr, blank = nullptr;
    DotOverlay overlay;
    bool overlayOnly = false;
    bool lockedOff = false;
    int mode = 0;

    const char* cursorMode() const {
        return overlayOnly ? "overlay" : "system";
    }

    HCURSOR make(bool hidden) {
        int n = GetSystemMetrics(SM_CXCURSOR);
        if (n <= 0) n = 32;
        BITMAPINFO bi{};
        bi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
        bi.bmiHeader.biWidth = n;
        bi.bmiHeader.biHeight = -n;
        bi.bmiHeader.biPlanes = 1;
        bi.bmiHeader.biBitCount = 32;
        bi.bmiHeader.biCompression = BI_RGB;
        void* data = nullptr;
        HBITMAP color = CreateDIBSection(nullptr, &bi, DIB_RGB_COLORS, &data, nullptr, 0);
        HBITMAP mask = CreateBitmap(n, n, 1, 1, nullptr);
        if (!color || !data || !mask) {
            if (color) DeleteObject(color);
            if (mask) DeleteObject(mask);
            check(false);
        }
        HDC dc = CreateCompatibleDC(nullptr);
        if (!dc) {
            DeleteObject(color);
            DeleteObject(mask);
            check(false);
        }
        HGDIOBJ old = SelectObject(dc, mask);
        PatBlt(dc, 0, 0, n, n, hidden ? WHITENESS : BLACKNESS);
        SelectObject(dc, old);
        DeleteDC(dc);
        paintDotPixels(static_cast<DWORD*>(data), n, hidden);
        ICONINFO icon{FALSE, static_cast<DWORD>(n / 2), static_cast<DWORD>(n / 2), mask, color};
        HCURSOR c = CreateIconIndirect(&icon);
        DeleteObject(color);
        DeleteObject(mask);
        check(c != nullptr);
        return c;
    }

    void init(HINSTANCE instance, const wchar_t* overlayClass) {
        SECURITY_ATTRIBUTES sa{static_cast<DWORD>(sizeof(sa)), nullptr, TRUE};
        active = CreateEventW(&sa, TRUE, FALSE, nullptr);
        ScopedHandle parent(OpenProcess(SYNCHRONIZE, TRUE, GetCurrentProcessId()));
        ScopedHandle ready(CreateEventW(&sa, TRUE, FALSE, nullptr));
        if (!active || !parent.h || !ready.h) {
            if (active) {
                CloseHandle(active);
                active = nullptr;
            }
            check(false);
        }
        wchar_t exe[MAX_PATH]{};
        DWORD exeLen = GetModuleFileNameW(nullptr, exe, MAX_PATH);
        if (exeLen == 0 || exeLen >= MAX_PATH) {
            CloseHandle(active);
            active = nullptr;
            check(false);
        }

        auto spawnGuard = [&](DWORD flags, PROCESS_INFORMATION& outPi) -> BOOL {
            wchar_t cmd[2 * MAX_PATH]{};
            int written = swprintf_s(cmd, L"\"%s\" --guard %p %p %p", exe, parent.h, active, ready.h);
            if (written <= 0) return FALSE;
            STARTUPINFOW si{};
            si.cb = static_cast<DWORD>(sizeof(si));
            outPi = {};
            return CreateProcessW(exe, cmd, nullptr, nullptr, TRUE, flags,
                                  nullptr, nullptr, &si, &outPi);
        };

        BOOL inJob = FALSE;
        if (!IsProcessInJob(GetCurrentProcess(), nullptr, &inJob)) {
            inJob = FALSE;
        }
        PROCESS_INFORMATION pi{};
        BOOL ok = FALSE;
        if (inJob != FALSE) {
            ok = spawnGuard(CREATE_BREAKAWAY_FROM_JOB | CREATE_NO_WINDOW, pi);
            if (ok != FALSE) {
                overlayOnly = false;
            } else {
                JOBOBJECT_EXTENDED_LIMIT_INFORMATION jinfo{};
                BOOL qok = QueryInformationJobObject(
                    nullptr,
                    JobObjectExtendedLimitInformation,
                    &jinfo,
                    static_cast<DWORD>(sizeof(jinfo)),
                    nullptr);
                if (qok != FALSE &&
                    (jinfo.BasicLimitInformation.LimitFlags & JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE) == 0) {
                    ok = spawnGuard(CREATE_NO_WINDOW, pi);
                    overlayOnly = false;
                } else {
                    overlayOnly = true;
                }
            }
        } else {
            ok = spawnGuard(CREATE_NO_WINDOW, pi);
            overlayOnly = false;
        }

        parent.reset();
        if (overlayOnly) {
            ready.reset();
            CloseHandle(active);
            active = nullptr;
            overlay.init(instance, overlayClass);
            return;
        }
        if (ok == FALSE) {
            ready.reset();
            CloseHandle(active);
            active = nullptr;
            check(false);
        }
        CloseHandle(pi.hThread);
        HANDLE waitHandles[2] = {ready.h, pi.hProcess};
        DWORD wr = WaitForMultipleObjects(2, waitHandles, FALSE, 1500);
        ready.reset();
        if (wr == WAIT_OBJECT_0) {
            guard = pi.hProcess;
            overlayOnly = false;
            dot = make(false);
            blank = make(true);
            return;
        }
        if (wr != WAIT_OBJECT_0 + 1) {
            TerminateProcess(pi.hProcess, 1);
            WaitForSingleObject(pi.hProcess, 500);
        }
        CloseHandle(pi.hProcess);
        guard = nullptr;
        CloseHandle(active);
        active = nullptr;
        overlayOnly = true;
        overlay.init(instance, overlayClass);
    }

    void set(int target) {
        bool useOverlay = false;
        bool showOverlay = false;
        {
            std::lock_guard<std::mutex> lock(mu);
            if (lockedOff) return;
            if (overlayOnly) {
                if (mode == target) return;
                mode = target;
                useOverlay = true;
                showOverlay = (target == 1);
            } else {
                if (mode == target) return;
                if (!target) {
                    if (restoreScheme()) {
                        if (active) ResetEvent(active);
                        mode = 0;
                    }
                    return;
                }
                if (!dot || !blank) return;
                if (active) SetEvent(active);
                mode = target;
                for (int id : {32512, 32513, 32514, 32515, 32516, 32642, 32643,
                               32644, 32645, 32646, 32648, 32649, 32650, 32651}) {
                    HCURSOR c = CopyCursor(target == 2 ? blank : dot);
                    check(c && SetSystemCursor(c, id));
                }
                return;
            }
        }
        if (useOverlay) {
            if (showOverlay) {
                POINT pt{};
                if (GetCursorPos(&pt)) overlay.moveTo(pt);
            } else {
                overlay.hide();
            }
        }
    }

    void syncOverlayPosition(POINT pt) {
        bool track = false;
        {
            std::lock_guard<std::mutex> lock(mu);
            track = overlayOnly && !lockedOff && mode == 1;
        }
        if (track) overlay.moveTo(pt);
    }

    void hideOverlay() {
        overlay.hide();
    }

    void destroyOverlay() {
        overlay.destroy();
    }

    // Callable from any thread (including stdinReaderLoop); never touches HWND.
    void emergencyRestore() {
        std::lock_guard<std::mutex> lock(mu);
        lockedOff = true;
        if (!overlayOnly) {
            if (mode != 0 || active != nullptr) {
                restoreScheme();
            }
            if (active) ResetEvent(active);
        }
        mode = 0;
    }

    ~Laser() {
        emergencyRestore();
        overlay.destroy();
        if (dot) DestroyCursor(dot);
        if (blank) DestroyCursor(blank);
        if (guard) CloseHandle(guard);
        if (active) CloseHandle(active);
    }
};
