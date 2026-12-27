//go:build windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

/*
 * Nirnside's own place on the taskbar (owner, 27 December 2026: "the icons
 * are super low res on Windows' start bar").
 *
 * Why it was low. Nirnside's window is Edge's, opened with --app. Edge gives
 * such a window the page's favicon as its icon, and builds the window's big
 * icon (the one the taskbar draws) from the 16 pixel favicon, scaled up. No
 * favicon and no manifest changes that for a window that is not an
 * installed app: measured by others on the same kind of window (an Edge
 * --app window on localhost; github.com/marcelopedroso/maisim, pull request
 * 109), and seen here on Windows before this file existed.
 *
 * What makes it sharp. The taskbar draws a window's icon only where no
 * application stands behind the window. A window can be given one: an
 * explicit Application User Model ID with the relaunch properties beside it
 * (Microsoft Learn, "Application User Model IDs", and the pages of
 * System.AppUserModel.ID, .RelaunchCommand, .RelaunchDisplayNameResource
 * and .RelaunchIconResource: the icon "used for the taskbar group", read
 * from an .ico at any size the taskbar wants). So the window is given
 * Nirnside's own identity:
 *
 *   - its taskbar button is Nirnside's icon, from the app's own
 *     nirnside.ico (icon.go), sharp;
 *   - it is named Nirnside there, not Microsoft Edge;
 *   - pinning it pins Nirnside.exe, which starts the app. (Pinned as Edge's
 *     window it was a pin to an address that answers only while Nirnside
 *     runs.)
 *
 * Whose window (the rule is judgeWindow in taskbar.go). Only a window that
 * is all of: Edge's (msedge.exe, class Chrome_WidgetWin_1), visible, titled
 * "Nirnside…", and already carrying the ID Edge gives an --app window on
 * 127.0.0.1 (it holds "127.0.0.1_"). A normal Edge window with Nirnside in
 * a tab carries Edge's own ID and is never touched. Nothing of the window
 * is changed but those four properties; nothing of Edge's files or
 * settings is touched.
 *
 * Seen on Windows (a GitHub runner, Windows build 26100, Edge, 100% scale,
 * 27 December 2026): Edge's ID was "MSEdge.127.0.0.1_/"; the helper set
 * Nirnside's from its own process and read it back; forty seconds later
 * the window still carried it; and the taskbar's picture went from the
 * scaled-up favicon to the icon file's own 24 pixel drawing.
 *
 * Never in the launcher's own way. The work is done by this same program
 * started again with one argument, as a helper that lives about a minute:
 * a fault here ends the helper, never the launcher, and Nirnside opens
 * either way. A Microsoft Store install does none of it (the relaunch
 * command of a packaged app is not a path; see docs/notes.md).
 */

// Start the helper after Edge was asked for the window. Never waits, never fails the caller.
func startTaskbarHelper() {
	if taskbarOff || os.Getenv("NIRNSIDE_NO_TASKBAR_IDENTITY") == "1" {
		return
	}
	exe, err := os.Executable()
	if err != nil {
		return
	}
	cmd := exec.Command(exe, taskbarHelperArg)
	hideWindow(cmd)
	if err := cmd.Start(); err == nil {
		go func() { _ = cmd.Wait() }()
	}
}

type guid struct {
	Data1 uint32
	Data2 uint16
	Data3 uint16
	Data4 [8]byte
}

type propertyKey struct {
	fmtid guid
	pid   uint32
}

// PROPVARIANT holding a string (VT_LPWSTR), or nothing (VT_EMPTY). 24 bytes on x64.
type propVariant struct {
	vt       uint16
	reserved [3]uint16
	str      *uint16
	_        uintptr
}

type propertyStoreVtbl struct {
	QueryInterface, AddRef, Release, GetCount, GetAt, GetValue, SetValue, Commit uintptr
}

type propertyStore struct{ vtbl *propertyStoreVtbl }

const (
	vtEmpty  = 0
	vtLPWSTR = 31
)

var (
	iidPropertyStore = guid{0x886D8EEB, 0x8CF2, 0x4446, [8]byte{0x8D, 0x02, 0xCD, 0xBA, 0x1D, 0xBD, 0xCF, 0x99}}
	fmtidAppModel    = guid{0x9F4C2855, 0x9F79, 0x4B39, [8]byte{0xA8, 0xD0, 0xE1, 0xD4, 0x2D, 0xE1, 0xD5, 0xF3}}
	// Propkey.h: PKEY_AppUserModel_RelaunchCommand 2, _RelaunchIconResource 3, _RelaunchDisplayNameResource 4, _ID 5.
	pkeyRelaunchCommand = propertyKey{fmtidAppModel, 2}
	pkeyRelaunchIcon    = propertyKey{fmtidAppModel, 3}
	pkeyRelaunchName    = propertyKey{fmtidAppModel, 4}
	pkeyAppID           = propertyKey{fmtidAppModel, 5}

	tbUser32   = syscall.NewLazyDLL("user32.dll")
	tbShell32  = syscall.NewLazyDLL("shell32.dll")
	tbOle32    = syscall.NewLazyDLL("ole32.dll")
	tbKernel32 = syscall.NewLazyDLL("kernel32.dll")

	procEnumWindows         = tbUser32.NewProc("EnumWindows")
	procGetClassName        = tbUser32.NewProc("GetClassNameW")
	procGetWindowText       = tbUser32.NewProc("GetWindowTextW")
	procIsWindowVisible     = tbUser32.NewProc("IsWindowVisible")
	procGetWindowThreadPID  = tbUser32.NewProc("GetWindowThreadProcessId")
	procGetPropertyStore    = tbShell32.NewProc("SHGetPropertyStoreForWindow")
	procCoInitializeEx      = tbOle32.NewProc("CoInitializeEx")
	procPropVariantClear    = tbOle32.NewProc("PropVariantClear")
	procQueryProcessImage   = tbKernel32.NewProc("QueryFullProcessImageNameW")
	procCreateMutex         = tbKernel32.NewProc("CreateMutexW")
	errorAlreadyExists      = syscall.Errno(183)
	processQueryLimitedInfo = uint32(0x1000)
	coinitApartmentThreaded = uintptr(0x2)
	enumCallback            = syscall.NewCallback(enumWindow)
	enumFound               []uintptr
)

func enumWindow(hwnd uintptr, _ uintptr) uintptr {
	enumFound = append(enumFound, hwnd)
	return 1
}

func topWindows() []uintptr {
	enumFound = enumFound[:0]
	_, _, _ = procEnumWindows.Call(enumCallback, 0)
	return append([]uintptr(nil), enumFound...)
}

func windowClass(hwnd uintptr) string {
	buf := make([]uint16, 128)
	n, _, _ := procGetClassName.Call(hwnd, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	return syscall.UTF16ToString(buf[:n])
}

func windowTitle(hwnd uintptr) string {
	buf := make([]uint16, 256)
	n, _, _ := procGetWindowText.Call(hwnd, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	return syscall.UTF16ToString(buf[:n])
}

func windowVisible(hwnd uintptr) bool {
	r, _, _ := procIsWindowVisible.Call(hwnd)
	return r != 0
}

// The file name of the program that owns the window, lowercase ("msedge.exe"); "" when it cannot be told.
func windowProgram(hwnd uintptr) string {
	var pid uint32
	_, _, _ = procGetWindowThreadPID.Call(hwnd, uintptr(unsafe.Pointer(&pid)))
	if pid == 0 {
		return ""
	}
	h, err := syscall.OpenProcess(processQueryLimitedInfo, false, pid)
	if err != nil {
		return ""
	}
	defer syscall.CloseHandle(h)
	buf := make([]uint16, 1024)
	size := uint32(len(buf))
	r, _, _ := procQueryProcessImage.Call(uintptr(h), 0, uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size)))
	if r == 0 {
		return ""
	}
	return strings.ToLower(filepath.Base(syscall.UTF16ToString(buf[:size])))
}

func openPropertyStore(hwnd uintptr) *propertyStore {
	var store *propertyStore
	hr, _, _ := procGetPropertyStore.Call(hwnd, uintptr(unsafe.Pointer(&iidPropertyStore)), uintptr(unsafe.Pointer(&store)))
	if int32(hr) < 0 || store == nil || store.vtbl == nil {
		return nil
	}
	return store
}

func (s *propertyStore) release() {
	_, _, _ = syscall.SyscallN(s.vtbl.Release, uintptr(unsafe.Pointer(s)))
}

func (s *propertyStore) get(key *propertyKey) string {
	var pv propVariant
	hr, _, _ := syscall.SyscallN(s.vtbl.GetValue, uintptr(unsafe.Pointer(s)), uintptr(unsafe.Pointer(key)), uintptr(unsafe.Pointer(&pv)))
	if int32(hr) < 0 {
		return ""
	}
	// The string is the system's, ended by a zero: read it out, then give it back.
	var out []uint16
	if pv.vt == vtLPWSTR && pv.str != nil {
		for p := pv.str; *p != 0 && len(out) < 2048; p = (*uint16)(unsafe.Add(unsafe.Pointer(p), 2)) {
			out = append(out, *p)
		}
	}
	_, _, _ = procPropVariantClear.Call(uintptr(unsafe.Pointer(&pv)))
	return syscall.UTF16ToString(out)
}

func (s *propertyStore) set(key *propertyKey, value string) bool {
	str, err := syscall.UTF16PtrFromString(value)
	if err != nil {
		return false
	}
	pv := propVariant{vt: vtLPWSTR, str: str}
	hr, _, _ := syscall.SyscallN(s.vtbl.SetValue, uintptr(unsafe.Pointer(s)), uintptr(unsafe.Pointer(key)), uintptr(unsafe.Pointer(&pv)))
	runtime.KeepAlive(str)
	return int32(hr) >= 0
}

// What the taskbar is told about the window: how to start Nirnside again, its name and its icon.
type taskbarIdentity struct {
	command string
	icon    string
}

func nirnsideIdentity() taskbarIdentity {
	exe, _ := os.Executable()
	root := filepath.Dir(exe)
	if installed := detectExistingRoot(root); installed != "" {
		if _, err := os.Stat(filepath.Join(installed, "Nirnside.exe")); err == nil {
			exe, root = filepath.Join(installed, "Nirnside.exe"), installed
		}
	}
	// The app's own icon file (icon.go: never an old one left in the install
	// folder); with no app yet, the icon inside this program.
	icon := exe + ",0"
	if p := currentIcon(root); p != "" {
		icon = p + ",0"
	}
	return taskbarIdentity{command: `"` + exe + `"`, icon: icon}
}

type labelResult struct {
	hwnd    uintptr
	title   string
	before  string
	after   string
	changed bool
}

// Give every Nirnside window of Edge's Nirnside's identity. Returns what it found, for the report.
func labelNirnsideWindows(id taskbarIdentity) []labelResult {
	var out []labelResult
	for _, hwnd := range topWindows() {
		if !windowVisible(hwnd) || windowClass(hwnd) != edgeClass {
			continue
		}
		title := windowTitle(hwnd)
		if !strings.HasPrefix(title, titleStart) {
			continue
		}
		program := windowProgram(hwnd)
		if program != edgeProgram {
			continue
		}
		store := openPropertyStore(hwnd)
		if store == nil {
			continue
		}
		before := store.get(&pkeyAppID)
		res := labelResult{hwnd: hwnd, title: title, before: before, after: before}
		switch judgeWindow(windowFacts{class: edgeClass, title: title, program: program, appID: before}) {
		case alreadyNamed:
			// Already ours.
		case oursToName:
			// The relaunch properties first, the ID last: the taskbar reads them when the ID is set.
			ok := store.set(&pkeyRelaunchCommand, id.command) &&
				store.set(&pkeyRelaunchName, "Nirnside") &&
				store.set(&pkeyRelaunchIcon, id.icon) &&
				store.set(&pkeyAppID, nirnsideAppID)
			res.after = store.get(&pkeyAppID)
			res.changed = ok && res.after == nirnsideAppID
		default:
			// A normal Edge window, or somebody else's app window: not ours to name.
			store.release()
			continue
		}
		store.release()
		out = append(out, res)
	}
	return out
}

// Every visible window of Edge's kind, with what the rule says of it. Changes nothing.
func lookAtWindows() {
	verdicts := map[windowVerdict]string{notOurs: "left alone", oursToName: "ours to name", alreadyNamed: "named"}
	for _, hwnd := range topWindows() {
		class := windowClass(hwnd)
		if !windowVisible(hwnd) || class != edgeClass {
			continue
		}
		w := windowFacts{class: class, title: windowTitle(hwnd), program: windowProgram(hwnd)}
		if store := openPropertyStore(hwnd); store != nil {
			w.appID = store.get(&pkeyAppID)
			store.release()
		}
		fmt.Printf("look %#x %s %q id %q: %s\n", hwnd, w.program, w.title, w.appID, verdicts[judgeWindow(w)])
	}
}

// The helper: wait for Nirnside's window, name it, stay a little in case Edge names it again, and go.
// With "report" it says what it did; with "look" it only says what it sees. Both are for finding a fault.
func runTaskbarHelper(args []string) {
	if len(args) > 0 && args[0] == "look" {
		runtime.LockOSThread()
		_, _, _ = procCoInitializeEx.Call(0, coinitApartmentThreaded)
		lookAtWindows()
		return
	}
	report := len(args) > 0 && args[0] == "report"
	say := func(format string, a ...any) {
		if report {
			fmt.Printf(format+"\n", a...)
		}
	}
	// One helper at a time: a second one has nothing to add.
	name, _ := syscall.UTF16PtrFromString(`Local\NirnsideTaskbarIdentity`)
	if h, _, err := procCreateMutex.Call(0, 0, uintptr(unsafe.Pointer(name))); h == 0 || err == errorAlreadyExists {
		say("another helper is at work")
		return
	}
	runtime.LockOSThread()
	_, _, _ = procCoInitializeEx.Call(0, coinitApartmentThreaded)

	id := nirnsideIdentity()
	say("identity: %s  command %s  icon %s", nirnsideAppID, id.command, id.icon)
	const (
		waitFor = 75 * time.Second // for the window to appear at all
		stayFor = 12 * time.Second // after naming it, in case Edge sets its own ID once more
	)
	start := time.Now()
	var named time.Time
	seen := map[uintptr]bool{}
	for time.Since(start) < waitFor {
		for _, r := range labelNirnsideWindows(id) {
			if r.changed || !seen[r.hwnd] {
				say("window %#x %q: %q -> %q (set: %v)", r.hwnd, r.title, r.before, r.after, r.changed)
			}
			seen[r.hwnd] = true
			if r.after == nirnsideAppID && named.IsZero() {
				named = time.Now()
			}
		}
		if !named.IsZero() && time.Since(named) > stayFor {
			break
		}
		time.Sleep(400 * time.Millisecond)
	}
	say("done: %d window(s), named: %v", len(seen), !named.IsZero())
}
