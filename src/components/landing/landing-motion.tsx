"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

/**
 * Every animation of the landing page, in one client component. The sections
 * stay Server Components and only mark what moves with data attributes:
 *
 *   data-hero-*        the intro (word, line under it, dashboard, sides, chips)
 *   data-split         headings whose lines rise in when they scroll into view
 *   data-reveal        fades up into view (in batches)
 *   data-parallax      drifts against the scroll
 *   data-float         bobs gently (the two hero chips)
 *   data-stack-card    module cards: the one underneath shrinks and darkens
 *   data-module-link   the list item matching the card in view
 *   data-marquee-track slides forever
 *   data-step-line     draws with the scroll
 *   data-count         counts up from zero
 *   data-back-to-top   shown past the hero; its ring fills with the scroll
 *
 * Under "reduce motion" nothing moves and everything is shown as is.
 * Only transforms and opacity are animated.
 */
export function LandingMotion({ children, className }: { children: React.ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const container = root.current;
      if (!container) return;
      const q = gsap.utils.selector(container);

      // For everyone: the bar turns into a dark pill once the page leaves the top,
      // and "back to top" appears past the hero with its ring showing how far you read
      const nav = q("[data-landing-nav]")[0];
      const toTop = q("[data-back-to-top]")[0];
      const hero = q("[data-hero]")[0];
      const onScroll = (self: ScrollTrigger) => {
        const y = self.scroll();
        nav?.classList.toggle("is-scrolled", y > 40);
        if (toTop) {
          toTop.classList.toggle("is-visible", y > (hero?.offsetHeight ?? window.innerHeight) * 0.8);
          toTop.style.setProperty("--landing-progress", self.progress.toFixed(3));
        }
      };
      ScrollTrigger.create({ start: 0, end: "max", onUpdate: onScroll, onRefresh: onScroll });

      // The list beside the stacked cards follows the card in view (for everyone)
      const cards = q("[data-stack-card]");
      const moduleLinks = q("[data-module-link]");
      cards.forEach((card, i) => {
        ScrollTrigger.create({
          trigger: card,
          start: "top center",
          end: "bottom center",
          onToggle: (self) => {
            if (self.isActive) moduleLinks.forEach((link, j) => link.classList.toggle("is-active", j === i));
          },
        });
      });

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // ── Hero intro ──
        gsap.set(q("[data-hero-hide]"), { visibility: "visible", animation: "none" });
        const word = SplitText.create(q("[data-hero-word]"), { type: "chars" });
        gsap
          .timeline({ defaults: { ease: "power4.out" } })
          .from(word.chars, { yPercent: 70, autoAlpha: 0, rotate: 6, duration: 1.1, stagger: 0.05 })
          .from(q("[data-hero-sub]"), { y: 20, autoAlpha: 0, duration: 0.9 }, 0.45)
          .from(q("[data-hero-mock]"), { y: 140, autoAlpha: 0, duration: 1.3, ease: "power3.out" }, 0.35)
          .from(q("[data-hero-side]"), { y: 30, autoAlpha: 0, duration: 0.9, stagger: 0.12 }, 0.75)
          .from(q("[data-hero-chip]"), { scale: 0.6, autoAlpha: 0, duration: 0.7, stagger: 0.15, ease: "back.out(2)" }, 1.05);

        // The wordmark and its line sink a little slower than the page
        gsap.to(q("[data-hero-title]"), {
          y: 90,
          ease: "none",
          scrollTrigger: { trigger: q("[data-hero]")[0], start: "top top", end: "bottom top", scrub: true },
        });

        gsap.to(q("[data-float]"), { y: -8, duration: 2.6, ease: "sine.inOut", yoyo: true, repeat: -1, stagger: 0.9 });

        // ── Headings: line by line, behind a mask ──
        q("[data-split]").forEach((heading) => {
          SplitText.create(heading, {
            type: "lines",
            mask: "lines",
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.lines, {
                yPercent: 110,
                duration: 1,
                stagger: 0.12,
                ease: "power4.out",
                scrollTrigger: { trigger: heading, start: "top 88%", once: true },
              }),
          });
        });

        // ── Everything else fades up, a few at a time ──
        const reveals = q("[data-reveal]");
        gsap.set(reveals, { autoAlpha: 0, y: 40 });
        ScrollTrigger.batch(reveals, {
          start: "top 90%",
          once: true,
          onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1, ease: "power3.out", overwrite: true }),
        });

        q("[data-parallax]").forEach((el) => {
          gsap.fromTo(
            el,
            { y: 70 },
            { y: -50, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } },
          );
        });


        // ── Marquee: two copies, slide by one copy, repeat ──
        gsap.to(q("[data-marquee-track]"), { xPercent: -50, ease: "none", duration: 40, repeat: -1 });

        // ── Steps line ──
        gsap.from(q("[data-step-line]"), {
          scaleX: 0,
          ease: "none",
          scrollTrigger: { trigger: q("[data-steps]")[0], start: "top 75%", end: "bottom 65%", scrub: true },
        });

        // ── Counters ──
        q("[data-count]").forEach((el) => {
          const end = Number(el.dataset.count);
          if (!end) return;
          const value = { n: 0 };
          el.textContent = "0";
          gsap.to(value, {
            n: end,
            duration: 1.8,
            ease: "power2.out",
            scrollTrigger: { trigger: el, start: "top 90%", once: true },
            onUpdate: () => {
              el.textContent = String(Math.round(value.n));
            },
          });
        });
      });

      // ── Stacked module cards (sticky from md up; on phones a card is taller
      // than the screen, so they simply follow each other): the one underneath
      // shrinks and darkens as the next one lands on it ──
      mm.add("(prefers-reduced-motion: no-preference) and (min-width: 768px)", () => {
        cards.forEach((card, i) => {
          const next = cards[i + 1];
          if (!next) return;
          const scrollTrigger = { trigger: next, start: "top 55%", end: "top 15%", scrub: true };
          gsap.to(card.querySelector("[data-stack-inner]"), { scale: 0.94, ease: "none", scrollTrigger });
          gsap.to(card.querySelector("[data-stack-shade]"), { opacity: 0.25, ease: "none", scrollTrigger });
        });
      });

      // The phone menu closes once a section link is chosen
      const menu = q("details.landing-menu")[0] as HTMLDetailsElement | undefined;
      const closeMenu = (event: Event) => {
        if (menu && (event.target as HTMLElement).closest("a")) menu.open = false;
      };
      menu?.addEventListener("click", closeMenu);
      return () => menu?.removeEventListener("click", closeMenu);
    },
    { scope: root },
  );

  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
