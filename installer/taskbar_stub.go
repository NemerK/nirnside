//go:build !windows

package main

// Only Windows has a taskbar to name a window on (taskbar_windows.go).

func startTaskbarHelper() {}

func runTaskbarHelper(args []string) {}
