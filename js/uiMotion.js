import { animate, scroll, stagger } from "motion";

const EASE_OUT = [0.22, 1, 0.36, 1];
const EASE_IN = [0.4, 0, 1, 1];
const reduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Top scroll-progress bar (Motion scroll) ---------- */
export function initScrollProgress(bar, tracker) {
  let raf = 0;
  const set = (value) => {
    const p = Math.min(1, Math.max(0, Number(value) || 0));
    bar.style.transform = `scaleX(${p})`;
    tracker?.setAttribute("aria-valuenow", String(Math.round(p * 100)));
  };

  set(0);
  const cancel = scroll((progress) => set(progress), { axis: "y" });

  const refresh = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      set(max > 0 ? window.scrollY / max : 0);
    });
  };
  window.addEventListener("load", refresh, { once: true });
  refresh();

  return () => {
    cancel?.();
    cancelAnimationFrame(raf);
    window.removeEventListener("load", refresh);
  };
}

/* ---------- Button press feedback ---------- */
export function initButtonFeedback() {
  if (reduced()) return;
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!(event.target instanceof Element) || event.button > 0) return;
      const target = event.target.closest("button, a.btn");
      if (!target || target.disabled) return;
      animate(
        target,
        { scale: [1, 0.955, 1] },
        { duration: 0.28, ease: "easeOut" }
      );
    },
    { passive: true }
  );
}

/* ---------- Staggered entrance reveals (Motion animate + stagger) ---------- */
export function animateHeroEntrance() {
  if (reduced()) return;
  const items = [...document.querySelectorAll("[data-hero-item]")];
  if (!items.length) return;
  animate(
    items,
    { opacity: [0, 1], y: [18, 0] },
    {
      duration: 0.8,
      delay: stagger(0.075, { startDelay: 0.16 }),
      ease: EASE_OUT,
    }
  );
}

export function initEntranceReveals() {
  if (reduced()) return;
  if (!("IntersectionObserver" in window)) return;

  document.querySelectorAll("[data-reveal-group]").forEach((group) => {
    const items = [...group.querySelectorAll("[data-reveal]")];
    if (!items.length) return;

    items.forEach((item) => {
      item.style.opacity = "0";
      item.style.transform = "translateY(22px)";
    });

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        animate(
          items,
          { opacity: [0, 1], y: [22, 0] },
          {
            duration: 0.7,
            delay: stagger(0.065, { startDelay: 0.05 }),
            ease: EASE_OUT,
          }
        );
      },
      { threshold: 0.04, rootMargin: "0px 0px -6% 0px" }
    );
    observer.observe(group);
  });
}

/* ---------- Catalog filter transitions (Motion stagger) ---------- */
export function animateCatalogFilter(cards) {
  if (reduced() || !cards?.length) return;
  animate(
    cards,
    { opacity: [0, 1], y: [16, 0], scale: [0.975, 1] },
    {
      duration: 0.45,
      delay: stagger(0.05),
      ease: EASE_OUT,
    }
  );
}

/* ---------- Cart badge + micro-interactions ---------- */
export function pulseCartBadge(element) {
  if (reduced() || !element) return;
  animate(
    element,
    { scale: [1, 1.32, 1] },
    { duration: 0.42, ease: "easeOut" }
  );
}

export function pulseElement(element) {
  if (reduced() || !element) return;
  animate(
    element,
    { opacity: [0.55, 1] },
    { duration: 0.3, ease: "easeOut" }
  );
}

/* ---------- Cart drawer (Motion) ---------- */
export function openDrawerMotion(panel, backdrop) {
  if (reduced()) {
    panel.style.transform = "none";
    backdrop.style.opacity = "1";
    return Promise.resolve();
  }
  panel.style.transform = "translateX(100%)";
  backdrop.style.opacity = "0";
  animate(backdrop, { opacity: [0, 1] }, { duration: 0.35, ease: "easeOut" });
  return Promise.resolve(
    animate(
      panel,
      { transform: ["translateX(100%)", "translateX(0%)"] },
      { duration: 0.55, ease: EASE_OUT }
    )
  );
}

export function closeDrawerMotion(panel, backdrop) {
  if (reduced()) {
    panel.style.transform = "";
    backdrop.style.opacity = "";
    return Promise.resolve();
  }
  const p = animate(
    panel,
    { transform: ["translateX(0%)", "translateX(100%)"] },
    { duration: 0.34, ease: EASE_IN }
  );
  const b = animate(
    backdrop,
    { opacity: [1, 0] },
    { duration: 0.28, ease: "easeOut", delay: 0.04 }
  );
  return Promise.allSettled([p, b]).then(() => {
    panel.style.transform = "";
    backdrop.style.opacity = "";
  });
}

/* ---------- Prescription modal (Motion) ---------- */
export function openModalMotion(panel, backdrop) {
  if (reduced()) {
    panel.style.opacity = "1";
    panel.style.transform = "none";
    backdrop.style.opacity = "1";
    return Promise.resolve();
  }
  panel.style.opacity = "0";
  panel.style.transform = "translateY(16px) scale(0.97)";
  backdrop.style.opacity = "0";
  animate(backdrop, { opacity: [0, 1] }, { duration: 0.3, ease: "easeOut" });
  return Promise.resolve(
    animate(
      panel,
      {
        opacity: [0, 1],
        transform: ["translateY(16px) scale(0.97)", "translateY(0px) scale(1)"],
      },
      { duration: 0.42, ease: EASE_OUT }
    )
  );
}

export function closeModalMotion(panel, backdrop) {
  if (reduced()) {
    panel.style.opacity = "";
    panel.style.transform = "";
    backdrop.style.opacity = "";
    return Promise.resolve();
  }
  const p = animate(
    panel,
    {
      opacity: [1, 0],
      transform: ["translateY(0px) scale(1)", "translateY(12px) scale(0.98)"],
    },
    { duration: 0.24, ease: "easeIn" }
  );
  const b = animate(
    backdrop,
    { opacity: [1, 0] },
    { duration: 0.24, ease: "easeOut" }
  );
  return Promise.allSettled([p, b]).then(() => {
    panel.style.opacity = "";
    panel.style.transform = "";
    backdrop.style.opacity = "";
  });
}

/* ---------- Toast (Motion) ---------- */
export function animateToastIn(element) {
  if (reduced()) {
    element.style.opacity = "1";
    element.style.transform = "none";
    return Promise.resolve();
  }
  element.style.opacity = "0";
  element.style.transform = "translateY(14px) scale(0.97)";
  return Promise.resolve(
    animate(
      element,
      {
        opacity: [0, 1],
        transform: ["translateY(14px) scale(0.97)", "translateY(0px) scale(1)"],
      },
      { duration: 0.36, ease: EASE_OUT }
    )
  );
}

export function pulseToast(element) {
  if (reduced() || !element) return;
  animate(
    element,
    { scale: [0.97, 1] },
    { duration: 0.26, ease: "easeOut" }
  );
}

export function animateToastOut(element) {
  if (reduced()) {
    element.style.opacity = "";
    element.style.transform = "";
    return Promise.resolve();
  }
  return Promise.resolve(
    animate(
      element,
      {
        opacity: [1, 0],
        transform: ["translateY(0px) scale(1)", "translateY(10px) scale(0.98)"],
      },
      { duration: 0.22, ease: "easeIn" }
    )
  ).then(() => {
    element.style.opacity = "";
    element.style.transform = "";
  });
}
