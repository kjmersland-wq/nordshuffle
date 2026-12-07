import { useEffect } from "react";

/** Scroll reveals ([data-reveal]) and light parallax ([data-parallax="0.2"]) with one observer + one rAF. */
export function useMotion(key: string) {
  useEffect(() => {
    document.documentElement.classList.add("js");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-in)");
    const io = new IntersectionObserver(
      // Reveal slightly before an element enters the viewport (and anything already scrolled past),
      // so content never sits invisible on screen — matters most on short mobile viewports.
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add("is-in"); io.unobserve(e.target); }
        }),
      { rootMargin: "0px 0px 15% 0px", threshold: 0 },
    );
    els.forEach((el) => (reduce ? el.classList.add("is-in") : io.observe(el)));
    if (reduce) return () => io.disconnect();
    const px = Array.from(document.querySelectorAll<HTMLElement>("[data-parallax]"));
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        for (const el of px) {
          const r = el.getBoundingClientRect();
          const speed = Number(el.dataset["parallax"] ?? 0.2);
          el.style.transform = `translate3d(0, ${(r.top + r.height / 2 - window.innerHeight / 2) * -speed}px, 0)`;
        }
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [key]);
}
