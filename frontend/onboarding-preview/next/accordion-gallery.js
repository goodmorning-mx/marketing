/**
 * Native HTML adaptation of React Bits AccordionGallery (JS-CSS).
 * Registry: https://reactbits.dev/r/AccordionGallery-JS-CSS.json
 * Uses the registry's GSAP flex-growth, perspective, tilt and hover/focus.
 * Panels contain the existing live GoodMarketing data and controls.
 */
(() => {
  function createAccordionGallery(root, {
    defaultIndex = 0,
    expandRatio = 0.52,
    trigger = "hover",
    overlayColor = "#0b0b0c",
    duration = 0.6,
    ease = "power3.out",
    tilt = 8,
    onSelect = () => {}
  } = {}) {
    const panels = Array.from(root.querySelectorAll(".ag-panel"));
    const headings = panels.map(panel => panel.querySelector("[data-overview-section]"));
    const count = panels.length;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ratio = Math.min(Math.max(expandRatio, 0.2), 0.9);
    const grow = count > 1 ? ratio * (count - 1) / (1 - ratio) : 1;
    let active = Math.min(Math.max(defaultIndex, -1), count - 1);
    let timeline;
    let horizontal = false;
    let firstRun = true;
    root.style.setProperty("--ag-overlay", overlayColor);

    function applyLayout(animate) {
      timeline?.kill();
      const dur = animate && !motion.matches ? duration : 0;
      root.dataset.active = headings[active]?.dataset.overviewSection || "none";
      root.dataset.horizontal = String(horizontal);
      timeline = gsap.timeline();
      panels.forEach((panel, index) => {
        const selected = horizontal && index === active;
        panel.classList.toggle("ag-panel--active", selected);
        headings[index].disabled = !horizontal;
        headings[index].setAttribute("aria-pressed", String(selected));
        const rotation = selected || active < 0 ? 0 : index < active ? tilt : -tilt;
        timeline.to(panel, {
          flexGrow: selected ? grow : 1,
          rotateY: horizontal ? rotation : 0,
          duration: dur, ease
        }, 0);
      });
    }

    let hoverTimer;
    let hoverIndex = -1;
    function cancelHover() {
      clearTimeout(hoverTimer);
      hoverIndex = -1;
    }

    function select(index) {
      cancelHover();
      if (!horizontal || index === active) return;
      active = index;
      onSelect(headings[index]?.dataset.overviewSection || "none");
      applyLayout(true);
    }

    function measure() {
      if (!root.clientWidth) return;
      const nextHorizontal = getComputedStyle(root).display === "flex";
      const changed = nextHorizontal !== horizontal;
      horizontal = nextHorizontal;
      if (changed || firstRun) applyLayout(false);
      firstRun = false;
    }

    let lastPointerX, lastPointerY;
    panels.forEach((panel, index) => {
      panel.addEventListener("pointermove", event => {
        if (trigger !== "hover" || event.pointerType !== "mouse") return;
        if (event.clientX === lastPointerX && event.clientY === lastPointerY) return;
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;
        if (index === active) {
          cancelHover();
          return;
        }
        if (index === hoverIndex) return;
        cancelHover();
        hoverIndex = index;
        hoverTimer = setTimeout(() => select(index), 120);
      });
      panel.addEventListener("focusin", () => select(index));
      headings[index].addEventListener("click", () => select(index));
      headings[index].addEventListener("keydown", event => {
        const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1
          : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
        if (!direction || !horizontal) return;
        event.preventDefault();
        const next = (index + direction + count) % count;
        select(next);
        headings[next].focus({ preventScroll: true });
      });
    });
    root.addEventListener("pointerleave", () => {
      cancelHover();
      lastPointerX = lastPointerY = undefined;
      if (defaultIndex < 0 && !root.contains(document.activeElement)) select(-1);
    });
    root.addEventListener("focusout", event => {
      if (defaultIndex < 0 && !root.contains(event.relatedTarget)) select(-1);
    });
    motion.addEventListener("change", () => applyLayout(false));
    new ResizeObserver(measure).observe(root);
    measure();
  }
  window.createAccordionGallery = createAccordionGallery;
})();
