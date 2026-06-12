// Reactive media-query hook (#10). Lets inline-styled components branch on viewport
// width WITHOUT touching the desktop styles: above the breakpoint everything renders
// exactly as before; below it, components opt into a mobile/tablet layout.
import { useEffect, useState } from "react";

export function useMediaQuery(query) {
  const get = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false);
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener ? mq.addEventListener("change", on) : mq.addListener(on);
    return () => (mq.removeEventListener ? mq.removeEventListener("change", on) : mq.removeListener(on));
  }, [query]);
  return matches;
}

// Shared breakpoint: at/below this width we are on a phone/tablet portrait layout.
export const MOBILE_Q = "(max-width: 820px)";
export function useIsMobile() { return useMediaQuery(MOBILE_Q); }
