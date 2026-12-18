import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText);

const DESKTOP_STORY = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
const state = { smoother: null, reduced: false };

export function refreshScrollTriggers() {
  ScrollTrigger.refresh();
}

export function setScrollLocked(locked) {
  document.documentElement.classList.toggle("scroll-locked", locked);
  if (state.smoother) state.smoother.paused(locked);
}

export function scrollToTarget(targetOrSelector, offset = 88) {
  const target =
    typeof targetOrSelector === "string"
      ? document.querySelector(targetOrSelector)
      : targetOrSelector;
  if (!target) return;

  const top = Math.max(
    0,
    window.scrollY + target.getBoundingClientRect().top - offset
  );

  if (state.smoother && !state.reduced) {
    state.smoother.scrollTo(top, true);
  } else {
    window.scrollTo({
      top,
      behavior: state.reduced ? "auto" : "smooth",
    });
  }
}

export function initScrollAnimations({ onHeroProgress } = {}) {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  state.reduced = prefersReduced;
  const cleanups = [];

  /* Smooth scrolling + data-speed / data-lag parallax (GSAP only) */
  if (!prefersReduced) {
    state.smoother = ScrollSmoother.create({
      smooth: 1,
      effects: true,
      smoothTouch: 0.1,
    });
  }

  /* Hero headline reveal via SplitText (wait for fonts to avoid bad line breaks) */
  const initHeadlines = () => {
    if (prefersReduced) return;
    const rows = gsap.utils.toArray(".hero-title__row");
    rows.forEach((row) => {
      SplitText.create(row, {
        type: "lines,words",
        mask: "lines",
        autoSplit: true,
        linesClass: "split-line",
        wordsClass: "split-word",
        onSplit(self) {
          return gsap.from(self.words, {
            yPercent: 125,
            rotate: 2,
            opacity: 0,
            duration: 0.9,
            stagger: 0.055,
            ease: "power3.out",
            delay: 0.12,
          });
        },
      });
    });
  };

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      initHeadlines();
      requestAnimationFrame(() => ScrollTrigger.refresh());
    });
  } else {
    initHeadlines();
  }

  /* Hero scroll progress feeds the Three.js scene */
  if (typeof onHeroProgress === "function") {
    if (prefersReduced) {
      onHeroProgress(0);
    } else {
      ScrollTrigger.create({
        trigger: ".hero",
        start: "top top",
        end: "bottom top",
        onRefresh: (self) => onHeroProgress(self.progress),
        onUpdate: (self) => onHeroProgress(self.progress),
      });
    }
  }

  /* Pinned care story: desktop + non-reduced only. Everything else uses the static layout. */
  const storySection = document.querySelector(".story");
  if (storySection) {
    const mm = gsap.matchMedia();
    mm.add(DESKTOP_STORY, () => {
      const scrollEl = storySection.querySelector(".story-scroll");
      const pin = storySection.querySelector(".story-pin");
      const steps = gsap.utils.toArray(".story-step", storySection);
      const layers = gsap.utils.toArray(".story-layer", storySection);
      const meterFill = storySection.querySelector(".story-meter__fill");
      if (!scrollEl || !pin || layers.length < 3) return;

      storySection.classList.add("story-pin-mode");

      let activeIndex = 0;
      const setActive = (index) => {
        steps.forEach((step, i) => {
          const isActive = i === index;
          step.classList.toggle("is-active", isActive);
          if (isActive) step.setAttribute("aria-current", "step");
          else step.removeAttribute("aria-current");
        });
      };
      setActive(0);

      gsap.set(layers[0], { clipPath: "inset(0% 0% 0% 0%)", autoAlpha: 1, scale: 1 });
      gsap.set(layers[1], { clipPath: "inset(100% 0% 0% 0%)", autoAlpha: 1, scale: 1 });
      gsap.set(layers[2], { clipPath: "inset(100% 0% 0% 0%)", autoAlpha: 1, scale: 1 });

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: scrollEl,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.5,
          pin,
          pinSpacing: false,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate(self) {
            const i = self.progress < 0.36 ? 0 : self.progress < 0.7 ? 1 : 2;
            if (i !== activeIndex) {
              activeIndex = i;
              setActive(i);
            }
          },
        },
      });

      // Each new layer must fully cover the previous one before the old one
      // is hidden, otherwise the dark canvas shows through mid-transition.
      tl.to(
        layers[1],
        { clipPath: "inset(0% 0% 0% 0%)", duration: 0.4, ease: "power2.inOut" },
        0.7
      )
        .set(layers[0], { autoAlpha: 0 }, 1.1)
        .to(
          layers[2],
          { clipPath: "inset(0% 0% 0% 0%)", duration: 0.4, ease: "power2.inOut" },
          1.55
        )
        .set(layers[1], { autoAlpha: 0 }, 1.95);

      if (meterFill) {
        tl.fromTo(
          meterFill,
          { scaleY: 0 },
          { scaleY: 1, duration: 2.4, ease: "none" },
          0
        );
      }

      requestAnimationFrame(() => ScrollTrigger.refresh());

      return () => {
        storySection.classList.remove("story-pin-mode");
        steps.forEach((step) => {
          step.classList.remove("is-active");
          step.removeAttribute("aria-current");
        });
        gsap.set(layers, {
          clearProps: "clipPath,opacity,visibility,scale,transform,zIndex",
        });
        if (meterFill) gsap.set(meterFill, { clearProps: "transform" });
        ScrollTrigger.refresh();
      };
    });
    cleanups.push(() => mm.revert());
  }

  /* Metric counters: trigger once when scrolled into view */
  if (!prefersReduced) {
    const numberFormat = (value, decimals) =>
      value.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });

    gsap.utils.toArray("[data-count]").forEach((el) => {
      const end = Number(el.dataset.count);
      if (!Number.isFinite(end)) return;
      const decimals = Number(el.dataset.decimals || 0);
      const prefix = el.dataset.prefix || "";
      const suffix = el.dataset.suffix || "";
      const format = (value) => `${prefix}${numberFormat(value, decimals)}${suffix}`;
      const proxy = { value: 0 };
      el.textContent = format(0);

      gsap.to(proxy, {
        value: end,
        duration: 1.8,
        ease: "power2.out",
        scrollTrigger: {
          trigger: el.closest(".metric") || el,
          start: "top 84%",
          once: true,
        },
        onUpdate: () => {
          el.textContent = format(proxy.value);
        },
        onComplete: () => {
          el.textContent = format(end);
        },
      });
    });
  }

  /* Keep trigger positions accurate after late layout changes */
  const onLoad = () => {
    ScrollTrigger.refresh();
  };
  window.addEventListener("load", onLoad, { once: true });
  cleanups.push(() => window.removeEventListener("load", onLoad));

  return {
    refresh: refreshScrollTriggers,
    scrollTo: scrollToTarget,
    destroy() {
      cleanups.forEach((fn) => fn());
      if (state.smoother) {
        state.smoother.kill();
        state.smoother = null;
      }
    },
  };
}
