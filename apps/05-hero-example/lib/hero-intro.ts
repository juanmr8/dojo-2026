/* Homepage intro walls play once per browser session, gated on `data-intro-seen` on <html> (src/styles/choreography/hero-intro.css).
   Set by INTRO_SEEN_SCRIPT in <head> before first paint, and by <HeroIntroSeen /> on client navigation. Plain module: the server layout reads it. */

export const INTRO_SEEN_ATTR = "data-intro-seen";

const STORAGE_KEY = "hero-intro-seen";

/* try/catch because sessionStorage throws where storage is blocked; there the intro simply plays. */
export const INTRO_SEEN_SCRIPT = `try{if(sessionStorage.getItem("${STORAGE_KEY}"))document.documentElement.setAttribute("${INTRO_SEEN_ATTR}","");else sessionStorage.setItem("${STORAGE_KEY}","1")}catch(e){}`;
