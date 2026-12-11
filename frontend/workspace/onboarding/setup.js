(() => {
  const path = "/workspace/onboarding";
  const copy = window.GMOnboardingCopy;
  const $ = (id) => document.getElementById(id);
  const heading = $("setup-heading");
  const controls = $("setup-controls");
  const actions = $("setup-actions");
  const chat = $("setup-chat");
  const direct = $("setup-direct");
  const appearance = $("setup-appearance");
  const modeSwitch = $("setup-switch");
  const retry = $("setup-retry");
  const channelsHost = $("setup-channels");
  const sections = ["company", "brand", "offerings", "locations"];
  const language = () => document.documentElement.lang === "es" ? "es" : "en";
  const t = (key) => copy[language()][key] || key;
  const stepName = (step) => copy.steps[step][language() === "es" ? 1 : 0];
  const request = (suffix = "", options) => window.GMAuth.request(path + suffix, options);

  let draft, saved, primaryBrand, assets;
  let statusKey = "", statusRetry = null;
  let saving = null, timer = null, loadingAssets = null;
  let loadingChannels = false;
  const pending = new Map();
  let conversation = [], message = "", sending = false, chatError = "";

  function el(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function button(label, action, className = "secondary-link", key = "") {
    const item = el("button", label, className);
    item.type = "button";
    if (key) item.dataset.focusKey = key;
    item.addEventListener("click", action);
    return item;
  }

  function status(key, retryAction = null) {
    statusKey = key;
    statusRetry = retryAction;
    $("setup-status").textContent = key ? t(key) : "";
    retry.textContent = t("retry");
    retry.hidden = !retryAction;
  }
  retry.addEventListener("click", () => statusRetry?.());

  function rebuild() {
    draft = structuredClone(saved.draft);
    for (const change of pending.values()) change(draft);
  }

  function change(key, apply, { render = true, wait = false } = {}) {
    pending.delete(key);
    pending.set(key, apply);
    apply(draft);
    if (render) draw();
    clearTimeout(timer);
    if (wait) timer = setTimeout(flush, 400);
    else flush();
  }

  async function flush() {
    clearTimeout(timer);
    if (saving) return saving;
    if (!pending.size) return true;
    saving = save();
    try { return await saving; }
    finally { saving = null; }
  }

  async function save() {
    status("saving");
    let conflicts = 0;
    try {
      while (pending.size) {
        const changes = new Map(pending);
        const response = await request("", {
          method: "PUT",
          body: JSON.stringify({ revision: saved.revision, draft }),
        });
        if ([409, 412].includes(response.status) && conflicts++ < 2) {
          const latest = await request();
          if (!latest.ok) throw new Error();
          const data = await latest.json();
          saved = data;
          primaryBrand = data.primary_brand;
          rebuild();
          continue;
        }
        if (!response.ok) throw new Error();
        saved = await response.json();
        for (const [key, apply] of changes) {
          if (pending.get(key) === apply) pending.delete(key);
        }
        rebuild();
      }
      if (draft.complete) draw();
      status("saved");
      return true;
    } catch {
      if (draft.complete && !saved.draft.complete) {
        pending.delete("navigation");
        rebuild();
        draw();
      }
      status("saveFailed", flush);
      return false;
    }
  }

  function clearSection(data, section) {
    data.skipped = data.skipped.filter((item) => item !== section);
    data.not_applicable = data.not_applicable.filter((item) => item !== section);
  }

  function set(key, value, section, options) {
    change(key, (data) => {
      data[key] = value;
      if (section) clearSection(data, section);
    }, options);
  }

  function mode(value) {
    direct.open = value === "chat" && [1, 3].includes(draft.step);
    set("mode", value);
    heading.focus();
  }

  function go(step, state) {
    const current = sections[draft.step];
    direct.open = draft.mode === "chat" && [1, 3].includes(step);
    if (state) {
      change("status-" + current, (data) => {
        clearSection(data, current);
        data[state].push(current);
      }, { render: false, wait: true });
    }
    change("navigation", (data) => {
      data.step = step;
      data.complete = false;
    });
    heading.focus();
  }

  function input(label, key, value, onInput, options = {}) {
    const wrap = el("label", "", "field");
    const control = el(options.tag || "input");
    if (options.tag !== "textarea") control.type = options.type || "text";
    Object.assign(control, options.props);
    if (value !== null) control.value = value;
    control.dataset.focusKey = key;
    control.addEventListener(options.event || "input", () => onInput(control));
    wrap.append(el("span", label), control);
    return wrap;
  }

  function choices(label, key, values, selected, onChoose, multiple = false, labels = t) {
    const fieldset = el("fieldset", "", "setup-group");
    const options = el("div", "", "setup-choices");
    fieldset.append(el("legend", label), options);
    for (const value of values) {
      const option = el("label", "", "setup-choice");
      const control = el("input");
      control.type = multiple ? "checkbox" : "radio";
      control.name = key;
      control.value = value;
      control.dataset.focusKey = key + "-" + value;
      control.checked = multiple ? selected.includes(value) : selected === value;
      control.addEventListener("change", () => onChoose(value, control.checked));
      option.append(control, el("span", labels(value)));
      options.append(option);
    }
    return fieldset;
  }

  function toggle(key, value, checked, section) {
    change(key + "-" + value, (data) => {
      data[key] = data[key].filter((item) => item !== value);
      if (checked) data[key].push(value);
      clearSection(data, section);
    });
  }

  function textField(key, section, maxLength, autocomplete, tag) {
    return input(t(key), key, draft[key], (control) =>
      set(key, control.value, section, { render: false, wait: true }),
      { tag, props: { maxLength, ...(autocomplete ? { autocomplete } : {}) } });
  }

  const businessLabel = (value) => t(({ product: "products", service: "services" })[value] || value);

  function company() {
    controls.append(
      input(t("businessName"), "name", draft.name, (node) =>
        set("name", node.value, "company", { render: false, wait: true }),
        { props: { maxLength: 160, autocomplete: "organization" } }),
      choices(t("offerType"), "business_types", ["product", "service", "other"], draft.business_types,
        (value, checked) => toggle("business_types", value, checked, "company"), true, businessLabel),
      textField("description", "company", Math.max(500, draft.description.length)),
    );
  }

  const legacyTone = () => {
    const tone = primaryBrand?.voice_tone;
    return ["friendly", "professional", "playful", "other"].includes(tone) ? "" : tone;
  };

  function brand() {
    controls.append(choices(t("tone"), "tone", ["friendly", "professional", "playful", "other"], draft.tone,
      (value) => set("tone", value, "brand")));
    const exampleKey = draft.tone + "Example";
    if (copy[language()][exampleKey]) controls.append(el("p", t(exampleKey), "setup-helper"));
    if (!draft.tone && legacyTone()) controls.append(el("p", legacyTone(), "setup-helper"));
    if (draft.tone) controls.append(button(t("clearTone"), () => set("tone", null, "brand")));
    const range = el("div", "", "setup-range");
    const examples = t("formalityExamples");
    const sample = el("p", examples[draft.formality ?? 2], "setup-helper");
    sample.id = "setup-range-example";
    const slider = input(t("formality"), "formality", draft.formality ?? 2, (node) => {
      sample.textContent = examples[node.value];
      set("formality", Number(node.value), "brand", { render: false, wait: true });
      selectionNote.textContent = "";
    }, { type: "range", props: { min: 0, max: 4, step: 1 } });
    const selectionNote = el("p", draft.formality === null ? t("noPreference") : "", "setup-helper");
    selectionNote.id = "setup-range-selection";
    slider.lastElementChild.setAttribute("aria-describedby", sample.id + " " + selectionNote.id);
    range.append(slider, sample, selectionNote, button(t("useFormality"), () => {
      set("formality", Number(slider.lastElementChild.value), "brand");
    }), button(t("clearFormality"), () => set("formality", null, "brand")));
    controls.append(range);
  }

  function updateOffering(id, field, value, wait = false) {
    change(id + "-" + field, (data) => {
      const offering = data.offerings.find((item) => item.id === id);
      if (offering) offering[field] = value;
      clearSection(data, "offerings");
    }, { render: !wait, wait });
  }

  function addOffering(kind = null) {
    const id = crypto.randomUUID();
    change(id, (data) => {
      data.offerings.push({ id, kind, name: "", photo: null });
      clearSection(data, "offerings");
    });
    controls.querySelector(`[data-focus-key="${id}-${kind ? "name" : "product"}"]`)?.focus();
  }

  async function readPhoto(file) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) throw new Error();
    const image = await createImageBitmap(file);
    const ratio = Math.min(1, 480 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const photo = canvas.toDataURL("image/webp", .75);
    if (!photo.startsWith("data:image/webp;base64,") || photo.length > 170_000) throw new Error();
    return photo;
  }

  function offerings() {
    const cards = draft.offerings.length ? draft.offerings : [{ id: "first", kind: null, name: "", photo: null }];
    for (const [index, item] of cards.entries()) {
      const card = el("section", "", "setup-card");
      card.append(choices(`${t("offering")} ${index + 1}`, item.id, ["product", "service"], item.kind, (value) =>
        item.id === "first" ? addOffering(value) : updateOffering(item.id, "kind", value)));
      if (item.kind) {
        card.append(input(t("offeringName"), item.id + "-name", item.name,
          (node) => updateOffering(item.id, "name", node.value, true), { props: { maxLength: 160 } }));
        if (item.photo) {
          const preview = el("img");
          preview.alt = t("savedPhoto");
          preview.src = item.photo;
          card.append(preview, button(t("removePhoto"), () => updateOffering(item.id, "photo", null)));
        } else {
          card.append(input(t("photo"), item.id + "-photo", null, async (node) => {
            if (!node.files[0]) return;
            try { updateOffering(item.id, "photo", await readPhoto(node.files[0])); }
            catch { status("photoInvalid"); }
          }, { type: "file", event: "change", props: { accept: "image/png,image/jpeg,image/webp" } }));
        }
      }
      if (item.id !== "first") {
        card.append(button(t("remove"), () => change(item.id, (data) => {
          data.offerings = data.offerings.filter((offering) => offering.id !== item.id);
        })));
      }
      controls.append(card);
    }
    if (draft.offerings.length && draft.offerings.length < 12) controls.append(button(t("add"), () => addOffering()));
  }

  function locations() {
    controls.append(choices(t("locationModes"), "location_modes", ["visit_us", "visit_customers", "online", "other"],
      draft.location_modes, (value, checked) => toggle("location_modes", value, checked, "locations"), true));
    if (draft.location_modes.includes("visit_us")) controls.append(textField("address", "locations", 300, "street-address"));
    if (draft.location_modes.includes("visit_customers")) controls.append(textField("service_area", "locations", 300));
  }

  function review() {
    const visual = assets ? [
      assets.logo && t("savedLogo"),
      (assets.custom_palette?.filename || assets.template_key) && t("savedPalette"),
      ...(assets.fonts || []).map((font) => font.name),
    ] : [];
    const visible = [
      [draft.name, draft.description, ...draft.business_types.map(businessLabel)],
      [draft.tone ? t(draft.tone) : legacyTone(), draft.formality === null ? "" : t("formalityExamples")[draft.formality], ...visual],
      draft.offerings.filter((item) => item.kind && item.name.trim()).map((item) =>
        [item.name, t(item.kind), item.photo && t("photoAdded")].filter(Boolean).join(" · ")),
      [...draft.location_modes.map(t), draft.location_modes.includes("visit_us") && draft.address,
        draft.location_modes.includes("visit_customers") && draft.service_area],
    ];
    for (const [index, values] of visible.entries()) {
      const section = sections[index];
      const items = values.filter(Boolean);
      const group = el("section", "", "setup-review");
      const title = stepName(index);
      const edit = button(t("edit"), () => {
        go(index);
        direct.open = true;
      });
      edit.setAttribute("aria-label", t("edit") + " " + title);
      group.append(el("h3", title), edit);
      const state = draft.not_applicable.includes(section) ? "na" : draft.skipped.includes(section) ? "skipped" : !items.length ? "unanswered" : "";
      if (state) group.append(el("p", t(state), "setup-saved-state setup-review-meta"));
      if (items.length) {
        const list = el("ul");
        for (const item of items) list.append(el("li", item));
        group.append(list);
      }
      controls.append(group);
    }
  }

  function prompt() {
    const section = sections[draft.step];
    if (draft.not_applicable.includes(section)) return t("chatNotApplicable");
    if (draft.skipped.includes(section)) return t("chatSkipped");
    const lines = t("chatPrompts")[draft.step];
    if (draft.step === 0) return lines[draft.name ? (draft.business_types.length ? 2 : 1) : 0];
    if (draft.step === 1) return lines[draft.tone || draft.formality !== null || legacyTone() ? 1 : 0];
    if (draft.step === 2) return lines[draft.offerings.some((item) => item.name.trim()) ? 1 : 0];
    return lines[!draft.location_modes.length ? 0 :
      draft.location_modes.includes("visit_us") && !draft.address ? 1 :
      draft.location_modes.includes("visit_customers") && !draft.service_area ? 2 : 3];
  }

  async function send() {
    if (sending || !message.trim() || !await flush()) return;
    if (draft.mode !== "chat" || draft.step >= 4 || sending) return;
    sending = true;
    chatError = "";
    const question = message;
    const revision = saved.revision;
    const step = draft.step;
    const previousQuestion = conversation.findLast((entry) => entry.step === step)?.reply || prompt();
    draw();
    try {
      const response = await request("/chat", {
        method: "POST",
        body: JSON.stringify({ revision, message: question.trim(), previous_question: previousQuestion }),
      });
      if ([409, 412].includes(response.status)) {
        if (saved.revision === revision && !pending.size) {
          const latest = await request();
          if (latest.ok && saved.revision === revision && !pending.size) {
            saved = await latest.json();
            rebuild();
          }
        }
        chatError = "stale";
        return;
      }
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (result.revision > saved.revision && !saving) {
        saved = result;
        rebuild();
      }
      conversation.push({ step, owner: question.trim(), reply: result.reply });
      message = "";
    } catch {
      chatError = "unavailable";
    } finally {
      sending = false;
      draw();
    }
  }

  function drawChat() {
    const thread = el("div", "", "setup-thread");
    thread.setAttribute("role", "log");
    thread.setAttribute("aria-live", "polite");
    const relevant = conversation.filter((entry) => entry.step === draft.step);
    for (const entry of relevant) thread.append(el("p", entry.owner, "setup-message owner"), el("p", entry.reply, "setup-message"));
    if (sending) thread.append(el("p", t("replyPending"), "setup-message"));
    const form = el("form", "", "setup-chat-form");
    form.append(input(t("message"), "chat-message", message, (node) => {
      message = node.value;
    }, { tag: "textarea", props: { rows: 2, maxLength: 2000, disabled: sending } }));
    const submit = el("button", t(chatError ? "retry" : "send"), "primary-link");
    submit.type = "submit";
    submit.disabled = sending;
    submit.dataset.focusKey = "chat-submit";
    form.append(submit);
    form.addEventListener("submit", (event) => { event.preventDefault(); send(); });
    chat.replaceChildren();
    if (!relevant.length) chat.append(el("p", prompt(), "setup-helper"));
    chat.append(thread, form, el("p", t("aboutChat"), "setup-helper"));
    thread.hidden = !relevant.length && !sending;
    if (chatError) {
      const error = el("p", t(chatError), "setup-helper");
      error.setAttribute("role", "alert");
      chat.append(error, button(t("manual"), () => mode("guided")));
    }
    thread.scrollTop = thread.scrollHeight;
  }

  async function mountAppearance() {
    if (loadingAssets || appearance.childElementCount) return;
    // Mount the workspace’s existing logo, palette, and font controls with their original asset API.
    loadingAssets = (async () => {
      try {
        const response = await fetch("/workspace/brand-brief/");
        if (!response.ok) throw new Error();
        const documentSource = new DOMParser().parseFromString(await response.text(), "text/html");
        const logo = documentSource.querySelector(".logo-upload-section");
        const visuals = documentSource.querySelector(".brand-assets");
        if (!logo || !visuals) throw new Error();
        const form = el("div");
        form.id = "brief-form";
        form.append(logo);
        appearance.append(form, visuals);
        for (const item of appearance.querySelectorAll("[data-i18n]")) item.textContent = item.dataset[language()];
        for (const item of appearance.querySelectorAll("[data-aria-en][data-aria-es]")) {
          item.setAttribute("aria-label", item.dataset[language() === "es" ? "ariaEs" : "ariaEn"]);
        }
        await new Promise((resolve, reject) => {
          const script = el("script");
          script.src = "/workspace/brand-assets.js?v=onboarding-1";
          script.onload = resolve;
          script.onerror = reject;
          document.head.append(script);
        });
      } catch {
        appearance.replaceChildren(button(t("visualFailed") + " " + t("retry"), () => {
          appearance.replaceChildren();
          mountAppearance();
        }));
      } finally { loadingAssets = null; }
    })();
    return loadingAssets;
  }

  async function readAppearance() {
    try {
      const response = await window.GMAuth.request("/workspace/brand-assets");
      if (response.ok) assets = (await response.json()).assets;
    } catch { /* The brand controls provide their own retry. */ }
  }
  document.addEventListener("goodmarketing:brand-assets-saved", (event) => {
    assets = event.detail.assets;
    if (draft) {
      change("visual-state", (data) => clearSection(data, "brand"), { render: draft.step === 4 });
    }
  });

  async function mountChannels() {
    if (loadingChannels || channelsHost.querySelector(".accounts-panel")) return;
    loadingChannels = true;
    try {
      const response = await fetch("/workspace/channels/");
      if (!response.ok) throw new Error();
      const page = new DOMParser().parseFromString(await response.text(), "text/html");
      const panel = page.querySelector(".accounts-panel");
      if (!panel) throw new Error();
      for (const node of panel.querySelectorAll("[data-i18n]")) {
        if (node.dataset[language()]) node.textContent = node.dataset[language()];
      }
      channelsHost.replaceChildren(panel);
      const script = el("script");
      script.src = "/workspace/meta-channels.js?v=inline-onboarding-1";
      await new Promise((resolve, reject) => {
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
    } catch {
      channelsHost.replaceChildren(el("p", t("channelsUnavailable")), button(t("retry"), mountChannels));
    } finally {
      loadingChannels = false;
    }
  }

  function draw() {
    if (!draft) return;
    channelsHost.hidden = !draft.mode;
    if (draft.mode) mountChannels();
    const active = document.activeElement;
    const focusKey = active?.dataset.focusKey;
    const selection = active?.matches('input[type="text"],textarea') ? [active.selectionStart, active.selectionEnd] : null;
    const step = draft.step;
    const inChat = draft.mode === "chat" && step < 4;
    const progress = $("setup-progress");
    progress.hidden = !draft.mode;
    modeSwitch.hidden = !draft.mode;
    modeSwitch.textContent = t(draft.mode === "chat" ? "toGuided" : "toChat");
    chat.hidden = !inChat;
    direct.hidden = !inChat;
    appearance.hidden = !draft.mode || step !== 1;
    actions.hidden = !draft.mode;
    direct.querySelector("summary").textContent = t("direct");
    const container = inChat ? direct : direct.parentNode;
    if (inChat) {
      if (controls.parentNode !== direct) direct.append(controls, appearance);
    } else if (controls.parentNode !== container) {
      container.insertBefore(controls, actions);
      container.insertBefore(appearance, actions);
    }
    controls.replaceChildren();
    actions.replaceChildren();
    if (!draft.mode) {
      heading.textContent = t("choose");
      const paths = el("div", "", "setup-paths");
      for (const value of ["chat", "guided"]) {
        const card = button("", () => mode(value), "setup-path");
        card.append(el("strong", t(value)), el("span", t(value + "Desc")));
        paths.append(card);
      }
      controls.append(paths);
      return;
    }
    const list = el("ol");
    for (const [index] of copy.steps.entries()) {
      const item = el("li");
      const tab = button(stepName(index), () => go(index), "", "step-" + index);
      if (index === step) tab.setAttribute("aria-current", "step");
      item.append(tab);
      list.append(item);
    }
    progress.replaceChildren(list);
    heading.textContent = step === 4 ? t(draft.complete ? "complete" : "review") : stepName(step);
    if (step < 4) {
      [company, brand, offerings, locations][step]();
      if (inChat) drawChat();
      const current = sections[step];
      if (draft.skipped.includes(current) || draft.not_applicable.includes(current)) {
        controls.append(el("p", t(draft.skipped.includes(current) ? "skipped" : "na"), "setup-saved-state"));
      }
      if (step === 1) mountAppearance();
      if (step > 0) actions.append(button(t("back"), () => go(step - 1)));
      if (step > 0) actions.append(button(t("skip"), () => go(step + 1, "skipped")),
        button(t("na"), () => go(step + 1, "not_applicable")));
      actions.append(button(t("next"), () => go(step + 1), "primary-link"));
    } else {
      review();
      if (draft.complete) {
        const home = el("a", t("workspace"), "primary-link");
        home.href = "/workspace/";
        actions.append(home);
      } else {
        actions.append(button(t("back"), () => go(3)), button(t("confirm"), () => {
          if (!draft.name.trim()) { status("nameRequired"); return; }
          change("navigation", (data) => {
            data.name = data.name.trim();
            data.complete = true;
          }, { render: false });
        }, "primary-link"));
      }
    }
    if (focusKey) {
      const newFocus = Array.from(document.querySelectorAll("[data-focus-key]")).find((node) => node.dataset.focusKey === focusKey);
      if (newFocus && active !== newFocus) {
        newFocus.focus({ preventScroll: true });
        if (selection) newFocus.setSelectionRange(...selection);
      }
    }
  }

  async function start() {
    if (!window.GMAuth.identity?.roles?.includes("owner") || !window.GMAuth.identity.permissions?.includes("marketing:write")) {
      heading.textContent = t("ownerOnly");
      return;
    }
    status("loading");
    try {
      const response = await request();
      if (!response.ok) throw new Error();
      saved = await response.json();
      primaryBrand = saved.primary_brand;
      rebuild();
      direct.open = draft.mode === "chat" && [1, 3].includes(draft.step);
      if (saved.revision && draft.language !== language()) document.querySelector(`[data-language="${draft.language}"]`)?.click();
      else if (!saved.revision && draft.language !== language()) set("language", language());
      status("");
      draw();
      readAppearance().then(() => { if (draft.step === 4) draw(); });
    } catch { status("loadFailed", start); }
  }

  modeSwitch.addEventListener("click", () => mode(draft.mode === "chat" ? "guided" : "chat"));
  document.addEventListener("goodmarketing:language-change", () => {
    status(statusKey, statusRetry);
    if (draft && draft.language !== language()) set("language", language());
    else draw();
  });
  if (window.GMAuth.identity) start();
  else document.addEventListener("goodmarketing:account-ready", start, { once: true });
})();
