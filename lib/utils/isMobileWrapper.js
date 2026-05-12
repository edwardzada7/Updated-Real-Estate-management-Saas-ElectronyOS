// SSR-safe detection of mobile app wrappers.
// Returns true when the current runtime is inside one of the supported
// native wrappers. We use this to hide actions that must only happen on
// the web platform (e.g. opening a billing portal, processing payments).
//
// Detection covers:
//   - ReactNativeWebView (RN WebView bridge)
//   - Capacitor (CapacitorJS)
//   - ElectronyOSApp (custom UA token for the ElectronyOS native shell)
//
// Status / read-only information (current plan, active features, etc.)
// should still be VISIBLE on mobile. Only ACTION buttons should be hidden.

export function isMobileWrapper() {
  if (typeof window === 'undefined') return false

  try {
    // 1. React Native WebView injects a global object on `window`.
    if (typeof window.ReactNativeWebView !== 'undefined') return true

    // 2. Capacitor exposes a global `Capacitor` object inside its WebView.
    if (typeof window.Capacitor !== 'undefined') return true

    // 3. Custom UA token used by the ElectronyOS native shell.
    const ua = (window.navigator && window.navigator.userAgent) || ''
    if (/ElectronyOSApp/i.test(ua)) return true
    if (/ReactNativeWebView/i.test(ua)) return true
    if (/Capacitor/i.test(ua)) return true
  } catch {
    // Defensive: any unexpected error => treat as not-wrapper (web).
    return false
  }

  return false
}

// React-friendly hook variant for client components.
// Returns null on the first render to avoid SSR/CSR hydration mismatches,
// then the actual boolean after mount.
import { useEffect, useState } from 'react'

export function useIsMobileWrapper() {
  const [value, setValue] = useState(null)
  useEffect(() => {
    setValue(isMobileWrapper())
  }, [])
  return value
}

export default isMobileWrapper
