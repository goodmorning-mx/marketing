/**
 * Adapted for native HTML range controls from Kokonut UI Liquid Slider v1.0.0.
 * Original author: Dorian Baffier (@dorianbaffier), MIT license.
 * Source: https://kokonutui.com/r/liquid-slider.json
 */
(() => {
  const VIEW_LEFT = 60;
  const VIEW_WIDTH = 148;
  const VIEW_TOP = 76;
  const VIEW_HEIGHT = 268;
  const LEFT = 84;
  const RIGHT = 196;
  const CX = (LEFT + RIGHT) / 2;
  const RADIUS = (RIGHT - LEFT) / 2;
  const RY = 9;
  const RIM_Y = 104;
  const FLOOR_Y = 312;
  const EMPTY_Y = FLOOR_Y;
  const FULL_Y = RIM_Y + 16;

  const COLUMNS = 34;
  const STEP = 1 / 120;
  const SPREAD = 2600;
  const TENSION = 30;
  const DAMPING = 2.4;
  const VISCOSITY = 22;
  const MAX_WAVE = 16;
  const GRAB = 900;
  const GRAB_REACH = 2.6;
  const GRAB_MAX = 14;
  const STIR = 0.55;
  const LEVEL_STIFFNESS = 220;
  const LEVEL_DAMPING = 26;
  const MAX_BUBBLES = 14;
  const REST_EPSILON = 0.02;

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const format = value => value.toFixed(2);
  const levelToY = level => EMPTY_Y - level * (EMPTY_Y - FULL_Y);
  const columnX = Array.from({ length: COLUMNS }, (_, i) =>
    Math.round((LEFT + i / (COLUMNS - 1) * (RIGHT - LEFT)) * 100) / 100);
  const depth = columnX.map(x =>
    Math.round(RY * Math.sqrt(Math.max(0, 1 - ((x - CX) / RADIUS) ** 2)) * 100) / 100);

  function surfacePath(levelY, heights) {
    let path = "";
    for (let i = 0; i < COLUMNS; i++) {
      const y = Math.min(levelY + heights[i] - depth[i], FLOOR_Y);
      path += (i === 0 ? "M" : "L") + format(columnX[i]) + " " + format(y);
    }
    for (let i = COLUMNS - 1; i >= 0; i--) {
      const y = Math.min(levelY + heights[i] + depth[i], FLOOR_Y + depth[i]);
      path += "L" + format(columnX[i]) + " " + format(y);
    }
    return path + "Z";
  }

  function bodyPath(levelY, heights) {
    let path = "";
    for (let i = 0; i < COLUMNS; i++) {
      const y = Math.min(levelY + heights[i] + depth[i], FLOOR_Y + depth[i]);
      path += (i === 0 ? "M" : "L") + format(columnX[i]) + " " + format(y);
    }
    return path + `L${RIGHT} ${FLOOR_Y} A${RADIUS} ${RY} 0 0 1 ${LEFT} ${FLOOR_Y}Z`;
  }

  function lipPath(levelY, heights) {
    let path = "";
    for (let i = 1; i < COLUMNS - 1; i++) {
      const y = Math.min(levelY + heights[i] + depth[i], FLOOR_Y + depth[i]);
      path += (i === 1 ? "M" : "L") + format(columnX[i]) + " " + format(y);
    }
    return path;
  }

  function heightAt(heights, x) {
    const t = clamp((x - LEFT) / (RIGHT - LEFT), 0, 1) * (COLUMNS - 1);
    const i = Math.floor(t);
    const j = Math.min(i + 1, COLUMNS - 1);
    return heights[i] + (heights[j] - heights[i]) * (t - i);
  }

  function createLiquidSlider(input) {
    const question = input.closest(".personality-scale");
    const page = question.closest("[data-step]");
    const endpoints = question.querySelector(".personality-ends");
    const min = Number(input.min);
    const max = Number(input.max);
    const increment = Number(input.step);
    const fraction = () => clamp((input.valueAsNumber - min) / (max - min), 0, 1);

    // Keep the native range as the single source of truth for values and
    // keyboard accessibility. The original Kokonut glass is its visual control.
    const control = document.createElement("div");
    control.className = "liquid-scale-control";
    input.before(control);
    control.append(input);
    input.classList.add("liquid-native-range");
    input.setAttribute("aria-orientation", "vertical");
    const display = document.createElement("div");
    display.className = "liquid-slider-display";
    control.append(display, endpoints);

    const glass = input.id + "-liquid-clip";
    const ticks = [0, 0.25, 0.5, 0.75, 1].map(tick => {
      const y = Math.round(levelToY(tick) + RY * 0.55);
      return `<line class="liquid-tick" x1="${RIGHT - 14}" x2="${RIGHT - 4}" y1="${y}" y2="${y}"/>`;
    }).join("");
    display.innerHTML = `<svg class="liquid-slider" aria-hidden="true" viewBox="${VIEW_LEFT} ${VIEW_TOP} ${VIEW_WIDTH} ${VIEW_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs><clipPath id="${glass}"><path d="M${LEFT} ${RIM_Y} L${RIGHT} ${RIM_Y} L${RIGHT} ${FLOOR_Y} A${RADIUS} ${RY} 0 0 1 ${LEFT} ${FLOOR_Y}Z"/></clipPath></defs>
      <path class="liquid-glass-back" d="M${LEFT} ${RIM_Y} A${RADIUS} ${RY} 0 0 1 ${RIGHT} ${RIM_Y} L${RIGHT} ${FLOOR_Y} A${RADIUS} ${RY} 0 0 1 ${LEFT} ${FLOOR_Y}Z"/>
      <path class="liquid-glass-floor" d="M${LEFT} ${FLOOR_Y} A${RADIUS} ${RY} 0 0 1 ${RIGHT} ${FLOOR_Y}"/>
      <g clip-path="url(#${glass})">
        <path class="liquid-body"/>
        ${Array.from({ length: MAX_BUBBLES }, () => '<circle class="liquid-bubble" r="1" opacity="0"/>').join("")}
        <path class="liquid-surface"/>
        <path class="liquid-lip"/>
      </g>
      ${ticks}
      <ellipse class="liquid-glass-edge" cx="${CX}" cy="${RIM_Y}" rx="${RADIUS}" ry="${RY}"/>
      <path class="liquid-glass-edge" d="M${LEFT} ${RIM_Y} L${LEFT} ${FLOOR_Y} A${RADIUS} ${RY} 0 0 0 ${RIGHT} ${FLOOR_Y} L${RIGHT} ${RIM_Y}"/>
      <line class="liquid-glass-reflection" x1="${LEFT + 9}" x2="${LEFT + 9}" y1="${RIM_Y + 22}" y2="${FLOOR_Y - 14}"/>
    </svg>`;

    const svg = display.querySelector("svg");
    const body = svg.querySelector(".liquid-body");
    const surface = svg.querySelector(".liquid-surface");
    const lip = svg.querySelector(".liquid-lip");
    const bubbleElements = Array.from(svg.querySelectorAll(".liquid-bubble"));
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const state = {
      heights: new Float64Array(COLUMNS),
      speeds: new Float64Array(COLUMNS),
      accels: new Float64Array(COLUMNS),
      level: fraction(),
      target: fraction(),
      levelSpeed: 0,
      bubbles: [],
      raf: 0,
      last: 0,
      carry: 0,
      held: false,
      pointerId: -1,
      px: 0,
      py: 0,
      pvx: 0,
      lastPx: 0,
      lastT: 0,
      seed: 1
    };

    const visible = () => !question.hidden && !page.hidden && !document.hidden;

    function random() {
      state.seed = state.seed * 16807 % 2147483647;
      return state.seed / 2147483647;
    }

    function draw() {
      const y = levelToY(state.level);
      body.setAttribute("d", bodyPath(y, state.heights));
      surface.setAttribute("d", surfacePath(y, state.heights));
      lip.setAttribute("d", lipPath(y, state.heights));
      bubbleElements.forEach((element, index) => {
        const bubble = state.bubbles[index];
        if (bubble) {
          element.setAttribute("cx", format(bubble.x + Math.sin(bubble.phase) * 1.6));
          element.setAttribute("cy", format(bubble.y));
          element.setAttribute("r", format(bubble.r));
          element.setAttribute("opacity", "1");
        } else {
          element.setAttribute("opacity", "0");
        }
      });
    }

    function settle() {
      cancelAnimationFrame(state.raf);
      state.raf = 0;
      state.last = 0;
      state.carry = 0;
      state.level = state.target;
      state.levelSpeed = 0;
      state.heights.fill(0);
      state.speeds.fill(0);
      state.bubbles.length = 0;
      draw();
    }

    // The fill level follows a spring, independently of the surface waves.
    function stepLevel() {
      const force = (state.target - state.level) * LEVEL_STIFFNESS - state.levelSpeed * LEVEL_DAMPING;
      state.levelSpeed += force * STEP;
      state.level += state.levelSpeed * STEP;
      if (state.levelSpeed > 0.5 && state.bubbles.length < MAX_BUBBLES && random() < state.levelSpeed * 0.05) {
        state.bubbles.push({
          x: LEFT + 10 + random() * (RIGHT - LEFT - 20),
          y: FLOOR_Y + 2,
          r: 1.2 + random() * 2,
          speed: 40 + random() * 50,
          phase: random() * Math.PI * 2
        });
      }
    }

    // Adjacent liquid columns exchange energy and settle into long sloshes.
    function stepWaves() {
      const { heights, speeds, accels } = state;
      const levelY = levelToY(state.level);
      let mean = 0;
      for (let i = 0; i < COLUMNS; i++) {
        const left = Math.max(i - 1, 0);
        const right = Math.min(i + 1, COLUMNS - 1);
        let acceleration = SPREAD * (heights[left] + heights[right] - 2 * heights[i]) +
          VISCOSITY * (speeds[left] + speeds[right] - 2 * speeds[i]) -
          TENSION * heights[i] - DAMPING * speeds[i];
        if (state.held) {
          const reach = (columnX[i] - state.px) / ((RIGHT - LEFT) / COLUMNS);
          const weight = Math.exp(-reach * reach / (GRAB_REACH * GRAB_REACH));
          const pull = clamp(state.py - (levelY + heights[i]), -GRAB_MAX, GRAB_MAX);
          acceleration += GRAB * pull * weight * 0.05;
          acceleration -= STIR * state.pvx * ((i - (COLUMNS - 1) / 2) / COLUMNS) * 60;
        }
        accels[i] = acceleration;
      }
      for (let i = 0; i < COLUMNS; i++) {
        speeds[i] += accels[i] * STEP;
        heights[i] = clamp(heights[i] + speeds[i] * STEP, -MAX_WAVE, MAX_WAVE);
        mean += heights[i];
      }
      mean /= COLUMNS;
      let energy = 0;
      for (let i = 0; i < COLUMNS; i++) {
        heights[i] -= mean;
        energy += Math.abs(heights[i]) + Math.abs(speeds[i]) * STEP;
      }
      return energy / COLUMNS;
    }

    function stepBubbles() {
      const levelY = levelToY(state.level);
      for (let i = state.bubbles.length - 1; i >= 0; i--) {
        const bubble = state.bubbles[i];
        bubble.y -= bubble.speed * STEP;
        bubble.phase += STEP * 9;
        if (bubble.y <= levelY + heightAt(state.heights, bubble.x) + 1) {
          const column = Math.round((bubble.x - LEFT) / (RIGHT - LEFT) * (COLUMNS - 1));
          state.speeds[clamp(column, 0, COLUMNS - 1)] -= 30 * bubble.r;
          state.bubbles.splice(i, 1);
        }
      }
    }

    function tick(now) {
      state.raf = 0;
      if (!visible() || motion.matches) {
        settle();
        return;
      }
      const elapsed = state.last ? Math.min((now - state.last) / 1000, 0.05) : STEP;
      state.last = now;
      state.carry += elapsed;
      let energy = 0;
      while (state.carry >= STEP) {
        stepLevel();
        energy = stepWaves();
        stepBubbles();
        state.carry -= STEP;
      }
      state.pvx *= 0.85;
      draw();
      const settled = !state.held && energy < REST_EPSILON &&
        Math.abs(state.target - state.level) < 0.0005 &&
        Math.abs(state.levelSpeed) < 0.001 && state.bubbles.length === 0;
      if (settled) {
        settle();
      } else {
        state.raf = requestAnimationFrame(tick);
      }
    }

    function wake() {
      if (motion.matches || !visible()) {
        settle();
      } else if (!state.raf) {
        state.raf = requestAnimationFrame(tick);
      }
    }

    function sync() {
      if (state.held) return;
      const target = fraction();
      if (!visible() || motion.matches) {
        state.target = target;
        settle();
      } else if (Math.abs(state.target - target) > 0.000001) {
        state.target = target;
        wake();
      }
    }

    function commit(next) {
      const snapped = clamp(Number((Math.round((next - min) / increment) * increment + min).toFixed(10)), min, max);
      const previous = input.valueAsNumber;
      if (snapped === previous && input.dataset.assessed) return;
      input.valueAsNumber = snapped;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      if (snapped !== previous && Math.floor((snapped - min) / ((max - min) / 4)) !==
        Math.floor((previous - min) / ((max - min) / 4))) {
        navigator.vibrate?.(4);
      }
    }

    function follow(event) {
      const rect = svg.getBoundingClientRect();
      const x = VIEW_LEFT + (event.clientX - rect.left) / rect.width * VIEW_WIDTH;
      const y = VIEW_TOP + (event.clientY - rect.top) / rect.height * VIEW_HEIGHT;
      const now = event.timeStamp;
      if (state.lastT && now > state.lastT) {
        const velocity = (x - state.lastPx) / ((now - state.lastT) / 1000);
        state.pvx = state.pvx * 0.6 + clamp(velocity, -900, 900) * 0.4;
      }
      state.lastPx = x;
      state.lastT = now;
      state.px = clamp(x, LEFT, RIGHT);
      state.py = clamp(y, FULL_Y, EMPTY_Y);
      const raw = clamp((EMPTY_Y - y) / (EMPTY_Y - FULL_Y), 0, 1);
      state.target = raw;
      commit(min + raw * (max - min));
      wake();
    }

    svg.addEventListener("pointerdown", event => {
      if (event.button !== 0 && event.pointerType === "mouse" || state.held) return;
      event.preventDefault();
      input.focus({ preventScroll: true });
      svg.setPointerCapture(event.pointerId);
      state.held = true;
      state.pointerId = event.pointerId;
      state.lastT = 0;
      state.pvx = 0;
      svg.classList.add("is-dragging");
      follow(event);
    });

    svg.addEventListener("pointermove", event => {
      if (state.held && event.pointerId === state.pointerId) follow(event);
    });

    function finish(event) {
      if (!state.held || event.pointerId !== state.pointerId) return;
      state.held = false;
      state.pointerId = -1;
      svg.classList.remove("is-dragging");
      state.target = fraction();
      input.dispatchEvent(new Event("change", { bubbles: true }));
      wake();
    }
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
      svg.addEventListener(event, finish);
    }

    input.addEventListener("keydown", event => {
      const value = input.valueAsNumber;
      const big = Math.max(increment, (max - min) / 10);
      const moves = {
        ArrowUp: value + increment,
        ArrowRight: value + increment,
        ArrowDown: value - increment,
        ArrowLeft: value - increment,
        PageUp: value + big,
        PageDown: value - big,
        Home: min,
        End: max
      };
      if (!Object.hasOwn(moves, event.key)) return;
      event.preventDefault();
      const next = moves[event.key];
      commit(next);
      state.target = fraction();
      input.dispatchEvent(new Event("change", { bubbles: true }));
      if (!motion.matches && next !== value) state.speeds[Math.floor(COLUMNS / 2)] += next > value ? -90 : 90;
      wake();
    });

    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    draw();
    return { sync };
  }

  window.createGuidedLiquidSlider = createLiquidSlider;
})();
