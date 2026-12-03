 (async () => {
  const STORAGE_KEY = "gm-manual-onboarding-preview-v1";
  let companyTemplate = { entityType: "Company", version: 1, coreFields: [{ key: "commercialName", draftKey: "companyName" }, { key: "description", draftKey: "description" }, { key: "companyType", draftKey: "companyType" }, { key: "primaryCustomer", draftKey: "customer" }] };
  try {
    const response = await fetch("/templates/bibles/company/profile.json", { credentials: "omit" });
    const profile = response.ok ? await response.json() : null;
    if (profile?.entityType === "Company" && profile.version === 1 && Array.isArray(profile.coreFields)) companyTemplate = profile;
  } catch { /* Keep the small inline profile fallback for offline preview use. */ }
  const names = ["Company", "Brand identity", "Brand voice and audience", "Products and services", "Business context", "Review"];
  const namesEs = ["Empresa", "Identidad de marca", "Voz de marca y audiencia", "Productos y servicios", "Contexto del negocio", "Revisión"];
  const t = {
    en: {
      count: (n) => `STEP ${n} OF 6`, continue: "Continue", back: "Back", review: "Review drafts", company: "Company", brand: "Brand identity", voice: "Brand voice and audience", offerings: "Products and services", context: "Business context", reviewTitle: "Review your Bible drafts", name: "What name do customers know your business by?", description: "What does your company do in one sentence?", companyType: "Does your company offer Products, Services, or Both?", productOnly: "Products", serviceOnly: "Services", bothTypes: "Both", brandName: "Suggested brand name", saveDraft: "Save company draft", same: "Use the commercial name as the suggested brand name", tone: "Brand tone", friendly: "Friendly", professional: "Professional", playful: "Playful", formality: "Casual ↔ Formal", customer: "Who does your company primarily serve?", offeringHint: "Add each product or service you want to include.", addOffering: "Add an offering", chooseType: "Choose a type", product: "Product", service: "Service", offeringName: "Offering name", remove: "Remove", delivery: "How do you deliver your products or services?", online: "Online", inPerson: "In person", both: "Both", location: "Main location or service area (optional)", representative: "Main representative (optional)", goal: "What is your main marketing goal? (optional)", edit: "Edit", skipped: "Optional sections skipped", skippedText: "No details were added for this optional section.", empty: "Not provided", local: "This development preview saves draft answers only in this browser. It does not create an account or contact an AI provider.", saved: "Saved in this browser", savedCompany: "Company draft saved in this browser", required: "Enter the commercial name to save the Company draft.", confirmed: "Core Company profile confirmed in this local preview.", needsConfirmation: "Review all four core answers and confirm them explicitly.", clearConfirm: "Clear this browser's preview draft?", cleared: "Preview draft cleared.", failed: "This browser could not save the preview draft.", confirmProfile: "Confirm core Company profile", reconfirm: "Confirm revised core profile", confirmedButton: "Core profile confirmed", confirmedAt: "Local preview confirmation", awaiting: "Not confirmed", bCompany: "Company Bible", bBrand: "Brand Bible", bAudience: "Audience Bible", bProducts: "Products and services Bible", bBusiness: "Business context Bible", bMarketing: "Marketing Bible", coreStatus: "Core profile confirmation", legalName: "A legal name is not collected or inferred.", goalSkipped: "Marketing goal", locationSkipped: "Location", representativeSkipped: "Representative", customerSkipped: "Primary customer", toneSkipped: "Brand tone", deliverySkipped: "Delivery model", offeringSkipped: "Products and services", companySkipped: "Company details", brandSkipped: "Brand identity"
    },
    es: {
      count: (n) => `PASO ${n} DE 6`, continue: "Continuar", back: "Atrás", review: "Revisar borradores", company: "Empresa", brand: "Identidad de marca", voice: "Voz de marca y audiencia", offerings: "Productos y servicios", context: "Contexto del negocio", reviewTitle: "Revisa tus borradores de Biblia", name: "¿Qué nombre conocen tus clientes?", description: "¿A qué se dedica tu empresa en una oración?", companyType: "¿Tu empresa ofrece Productos, Servicios o Ambos?", productOnly: "Productos", serviceOnly: "Servicios", bothTypes: "Ambos", brandName: "Nombre de marca sugerido", saveDraft: "Guardar borrador de empresa", same: "Usar el nombre comercial como nombre de marca sugerido", tone: "Tono de marca", friendly: "Amigable", professional: "Profesional", playful: "Divertido", formality: "Informal ↔ Formal", customer: "¿A quién atiende principalmente tu empresa?", offeringHint: "Agrega cada producto o servicio que quieras incluir.", addOffering: "Agregar producto o servicio", chooseType: "Elige un tipo", product: "Producto", service: "Servicio", offeringName: "Nombre", remove: "Quitar", delivery: "¿Cómo entregas tus productos o servicios?", online: "En línea", inPerson: "En persona", both: "Ambos", location: "Ubicación principal o zona de servicio (opcional)", representative: "Representante principal (opcional)", goal: "¿Cuál es tu principal objetivo de marketing? (opcional)", edit: "Editar", skipped: "Secciones opcionales omitidas", skippedText: "No se agregaron datos para esta sección opcional.", empty: "Sin respuesta", local: "Esta vista previa guarda las respuestas solo en este navegador. No crea una cuenta ni contacta a un proveedor de IA.", saved: "Guardado en este navegador", savedCompany: "Borrador de empresa guardado en este navegador", required: "Escribe el nombre comercial para guardar el borrador de empresa.", confirmed: "Perfil principal de empresa confirmado en esta vista previa local.", needsConfirmation: "Revisa las cuatro respuestas principales y confírmalas explícitamente.", clearConfirm: "¿Borrar el borrador de vista previa de este navegador?", cleared: "Borrador de vista previa borrado.", failed: "Este navegador no pudo guardar el borrador.", confirmProfile: "Confirmar perfil principal de empresa", reconfirm: "Confirmar perfil principal actualizado", confirmedButton: "Perfil principal confirmado", confirmedAt: "Confirmación en vista previa local", awaiting: "Sin confirmar", bCompany: "Biblia de empresa", bBrand: "Biblia de marca", bAudience: "Biblia de audiencia", bProducts: "Biblia de productos y servicios", bBusiness: "Biblia del contexto del negocio", bMarketing: "Biblia de marketing", coreStatus: "Confirmación del perfil principal", legalName: "No se recopila ni se deduce un nombre legal.", goalSkipped: "Objetivo de marketing", locationSkipped: "Ubicación", representativeSkipped: "Representante", customerSkipped: "Cliente principal", toneSkipped: "Tono de marca", deliverySkipped: "Modelo de entrega", offeringSkipped: "Productos y servicios", companySkipped: "Datos de empresa", brandSkipped: "Identidad de marca"
    }
  };
  const $ = (id) => document.getElementById(id);
  const lang = () => document.documentElement.lang === "es" ? "es" : "en";
  const copy = () => t[lang()];
  const makeId = () => globalThis.crypto?.randomUUID?.() || `company-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const clean = () => ({ step: 0, companyName: "", description: "", companyType: "", brandName: "", sameName: true, tone: "", formality: 2, customer: "", offerings: [], delivery: "", location: "", representative: "", goal: "", companyBible: { id: makeId(), entityType: companyTemplate.entityType, version: companyTemplate.version, status: "Draft", lastUpdated: new Date().toISOString(), confirmations: [] } });
  let draft = clean();
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (stored && stored.version === 1 && stored.draft && typeof stored.draft === "object") {
      const old = stored.draft;
      draft = { ...clean(), ...old, companyBible: { ...clean().companyBible, ...(old.companyBible || {}) }, offerings: Array.isArray(old.offerings) ? old.offerings : [] };
      if (!["products", "services", "both"].includes(draft.companyType)) draft.companyType = "";
    }
  } catch { /* Continue with an in-memory draft if storage is unavailable. */ }
  const coreValues = () => Object.fromEntries(companyTemplate.coreFields.map(({ key, draftKey }) => [key, ["companyName", "description", "customer"].includes(draftKey) ? draft[draftKey].trim() : draft[draftKey]]));
  const coreComplete = () => Object.values(coreValues()).every(Boolean);
  const currentConfirmation = () => draft.companyBible.confirmations.at(-1) || null;
  const isConfirmed = () => { const record = currentConfirmation(); return Boolean(record && record.revision === draft.companyBible.version && JSON.stringify(record.values) === JSON.stringify(coreValues())); };
  const persist = (changedCore = false) => {
    const now = new Date().toISOString();
    draft.companyBible.lastUpdated = now;
    if (changedCore) draft.companyBible.version += 1;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, draft })); $("saved-status").textContent = copy().saved; }
    catch { $("saved-status").textContent = copy().failed; }
  };
  const section = (label, child) => { const wrap = document.createElement("label"); wrap.className = "field"; const title = document.createElement("span"); title.textContent = label; wrap.append(title, child); return wrap; };
  const input = (key, label, multiline = false) => {
    const node = document.createElement(multiline ? "textarea" : "input"); node.value = draft[key] || ""; node.addEventListener("input", () => { const next = node.value; const changedCore = ["companyName", "description", "customer"].includes(key) && draft[key] !== next; draft[key] = next; if (key === "companyName" && draft.sameName) draft.brandName = next; persist(changedCore); if (key === "companyName") updateSaveButton(); }); return section(label, node);
  };
  const choices = (key, label, values, labels, type = "radio", core = false) => {
    const field = document.createElement("fieldset"); const legend = document.createElement("legend"); legend.textContent = label; field.append(legend);
    const row = document.createElement("div"); row.className = "choice-row";
    values.forEach((value, i) => { const option = document.createElement("label"); option.className = "choice"; const control = document.createElement("input"); control.type = type; control.name = key; control.value = value; control.checked = type === "checkbox" ? Boolean(draft[key]) : draft[key] === value; control.addEventListener("change", () => { const next = type === "checkbox" ? control.checked : value; const changedCore = core && draft[key] !== next; draft[key] = next; persist(changedCore); if (key === "sameName") renderStep(); if (core) updateConfirmation(); }); const text = document.createElement("span"); text.textContent = labels[i]; option.append(control, text); row.append(option); });
    field.append(row); return field;
  };
  const wizard = $("wizard"), welcome = $("welcome");
  const showWizard = () => { welcome.hidden = true; wizard.hidden = false; renderStep(); };
  $("start-manual").addEventListener("click", () => { showWizard(); $("step-title").focus(); });
  $("clear-draft").addEventListener("click", () => { if (!window.confirm(copy().clearConfirm)) return; try { localStorage.removeItem(STORAGE_KEY); } catch {} draft = clean(); renderStep(); $("saved-status").textContent = copy().cleared; });
  const updateLang = () => { if (!wizard.hidden) renderStep(); };
  document.addEventListener("goodmarketing:language-change", updateLang);
  const stepper = $("stepper");
  function nav() {
    stepper.replaceChildren();
    const labels = lang() === "es" ? namesEs : names;
    labels.forEach((name, i) => { const b = document.createElement("button"); b.type = "button"; b.disabled = i > draft.step; b.setAttribute("aria-current", String(draft.step === i ? "step" : "false")); const n = document.createElement("span"); n.className = "step-number"; n.textContent = String(i + 1); const text = document.createElement("span"); text.className = "step-label"; text.textContent = name; b.append(n, text); b.addEventListener("click", () => { if (i <= draft.step) { draft.step = i; persist(); renderStep(); } }); stepper.append(b); });
  }
  function updateSaveButton() {
    const button = $("save-company-draft");
    if (button) button.disabled = !draft.companyName.trim();
  }
  function saveCompanyDraft() {
    if (!draft.companyName.trim()) { $("saved-status").textContent = copy().required; return; }
    draft.companyBible.status = "Draft";
    persist();
    $("saved-status").textContent = copy().savedCompany;
  }
  function updateConfirmation() {
    const button = $("confirm-company-profile");
    const status = $("company-confirmation-status");
    if (!button || !status) return;
    button.disabled = !coreComplete() || isConfirmed();
    button.textContent = isConfirmed() ? copy().confirmedButton : currentConfirmation() ? copy().reconfirm : copy().confirmProfile;
    status.textContent = isConfirmed() ? `${copy().confirmedAt}: ${new Date(currentConfirmation().confirmedAt).toLocaleString(lang())}` : copy().awaiting;
  }
  function confirmCompanyProfile() {
    if (!coreComplete()) { $("saved-status").textContent = copy().needsConfirmation; return; }
    draft.companyBible.confirmations.push({ values: coreValues(), revision: draft.companyBible.version, confirmedAt: new Date().toISOString(), context: "local-preview" });
    persist();
    renderStep();
    $("saved-status").textContent = copy().confirmed;
  }
  function renderReview(host) {
    const c = copy(); const skipped = [];
    const addBible = (title, rows, editStep, skippedIf = []) => {
      const card = document.createElement("section"); card.className = "review-bible"; const header = document.createElement("header"); const h = document.createElement("h3"); h.textContent = title; const edit = document.createElement("button"); edit.type = "button"; edit.className = "secondary-link"; edit.textContent = c.edit; edit.addEventListener("click", () => { draft.step = editStep; persist(); renderStep(); }); header.append(h, edit); card.append(header); const dl = document.createElement("dl"); rows.forEach(([label, value]) => { const dt = document.createElement("dt"); dt.textContent = label; const dd = document.createElement("dd"); dd.textContent = value || c.empty; dl.append(dt, dd); }); card.append(dl); host.append(card); skipped.push(...skippedIf);
    };
    addBible(c.bCompany, [[c.name, draft.companyName], [c.description, draft.description], [c.companyType, draft.companyType ? c[{ products: "productOnly", services: "serviceOnly", both: "bothTypes" }[draft.companyType]] : ""], [c.customer, draft.customer], [c.coreStatus, isConfirmed() ? c.confirmedAt : c.awaiting]], 0, !draft.companyName && !draft.description && !draft.companyType ? [c.companySkipped] : []);
    const save = document.createElement("button"); save.id = "save-company-draft"; save.type = "button"; save.className = "secondary-link"; save.textContent = c.saveDraft; save.addEventListener("click", saveCompanyDraft); save.disabled = !draft.companyName.trim(); host.append(save);
    const confirm = document.createElement("button"); confirm.id = "confirm-company-profile"; confirm.type = "button"; confirm.className = "primary-link"; confirm.addEventListener("click", confirmCompanyProfile); host.append(confirm);
    const confirmationStatus = document.createElement("p"); confirmationStatus.id = "company-confirmation-status"; confirmationStatus.className = "preview-footnote"; confirmationStatus.setAttribute("role", "status"); host.append(confirmationStatus); updateConfirmation();
    addBible(c.bBrand, [[c.brandName, draft.brandName || (draft.sameName ? draft.companyName : "")], [c.tone, draft.tone ? c[draft.tone] : ""], [c.formality, String(draft.formality)]], 1, !draft.brandName && !draft.tone ? [c.brandSkipped, c.toneSkipped] : []);
    addBible(c.bAudience, [[c.customer, draft.customer]], 2, !draft.customer ? [c.customerSkipped] : []);
    const offered = draft.offerings.filter((o) => o.name.trim()).map((o) => `${o.kind === "service" ? c.service : o.kind === "product" ? c.product : c.chooseType}: ${o.name}`);
    addBible(c.bProducts, [[c.offerings, offered.join("\n")]], 3, !offered.length ? [c.offeringSkipped] : []);
    addBible(c.bBusiness, [[c.delivery, draft.delivery ? c[draft.delivery] : ""], [c.location, draft.location], [c.representative, draft.representative]], 4, [...(!draft.delivery ? [c.deliverySkipped] : []), ...(!draft.location ? [c.locationSkipped] : []), ...(!draft.representative ? [c.representativeSkipped] : [])]);
    addBible(c.bMarketing, [[c.goal, draft.goal]], 4, !draft.goal ? [c.goalSkipped] : []);
    const heading = document.createElement("h3"); heading.textContent = c.skipped; host.append(heading); const list = document.createElement("ul"); list.className = "skipped-list"; [...new Set(skipped)].forEach((item) => { const li = document.createElement("li"); li.textContent = `${item} — ${c.skippedText}`; list.append(li); }); if (!list.childElementCount) { const li = document.createElement("li"); li.textContent = c.empty; list.append(li); } host.append(list);
    const legal = document.createElement("p"); legal.className = "preview-footnote"; legal.textContent = c.legalName; host.append(legal);
    const note = document.createElement("p"); note.className = "preview-footnote"; note.textContent = c.local; host.append(note);
  }
  function renderStep() {
    const c = copy(), labels = lang() === "es" ? namesEs : names;
    draft.step = Math.max(0, Math.min(5, Number(draft.step) || 0));
    nav(); $("step-count").textContent = c.count(draft.step + 1); $("step-title").textContent = draft.step === 5 ? c.reviewTitle : labels[draft.step];
    const host = $("step-content"); host.replaceChildren(); host.className = draft.step === 5 ? "" : "step-fields";
    if (draft.step === 0) {
      host.append(input("companyName", c.name), input("description", c.description, true));
      host.append(choices("companyType", c.companyType, ["products", "services", "both"], [c.productOnly, c.serviceOnly, c.bothTypes], "radio", true));
      host.append(choices("sameName", "", ["sameName"], [c.same], "checkbox"));
      const brandField = input("brandName", c.brandName); const brandControl = brandField.querySelector("input,textarea"); brandControl.disabled = Boolean(draft.sameName); if (draft.sameName) brandControl.value = draft.companyName; host.append(brandField);
      const save = document.createElement("button"); save.id = "save-company-draft"; save.type = "button"; save.className = "secondary-link"; save.textContent = c.saveDraft; save.addEventListener("click", saveCompanyDraft); host.append(save); updateSaveButton();
    }
    if (draft.step === 1) { host.append(choices("tone", c.tone, ["friendly", "professional", "playful"], [c.friendly, c.professional, c.playful])); const range = document.createElement("input"); range.type = "range"; range.min = "0"; range.max = "4"; range.value = String(draft.formality ?? 2); range.addEventListener("input", () => { draft.formality = Number(range.value); persist(); }); host.append(section(c.formality, range)); }
    if (draft.step === 2) { host.append(input("customer", c.customer, true)); }
    if (draft.step === 3) { const hint = document.createElement("p"); hint.className = "step-hint"; hint.textContent = c.offeringHint; host.append(hint); const list = document.createElement("div"); list.className = "step-fields"; draft.offerings.forEach((offering, index) => { const row = document.createElement("div"); row.className = "offering-row"; const kind = document.createElement("select"); kind.setAttribute("aria-label", `${c.chooseType} ${index + 1}`); [["", c.chooseType], ["product", c.product], ["service", c.service]].forEach(([value, label]) => { const option = document.createElement("option"); option.value = value; option.textContent = label; kind.append(option); }); kind.value = offering.kind || ""; kind.addEventListener("change", () => { offering.kind = kind.value; persist(); }); const name = document.createElement("input"); name.value = offering.name || ""; name.placeholder = c.offeringName; name.setAttribute("aria-label", `${c.offeringName} ${index + 1}`); name.addEventListener("input", () => { offering.name = name.value; persist(); }); const remove = document.createElement("button"); remove.type = "button"; remove.className = "secondary-link remove-offering"; remove.textContent = "×"; remove.setAttribute("aria-label", c.remove); remove.addEventListener("click", () => { draft.offerings.splice(index, 1); persist(); renderStep(); }); row.append(kind, name, remove); list.append(row); }); host.append(list); const add = document.createElement("button"); add.type = "button"; add.className = "secondary-link"; add.textContent = `+ ${c.addOffering}`; add.addEventListener("click", () => { draft.offerings.push({ kind: "", name: "" }); persist(); renderStep(); host.querySelector(".offering-row:last-of-type input")?.focus(); }); host.append(add); }
    if (draft.step === 4) { host.append(choices("delivery", c.delivery, ["online", "inPerson", "both"], [c.online, c.inPerson, c.both])); host.append(input("location", c.location)); host.append(input("representative", c.representative)); host.append(input("goal", c.goal, true)); }
    if (draft.step === 5) renderReview(host);
    $("back").textContent = c.back; $("back").hidden = draft.step === 0; $("next").textContent = draft.step === 4 ? c.review : c.continue; $("next").hidden = draft.step === 5; $("saved-status").textContent = "";
  }
  $("back").addEventListener("click", () => { draft.step = Math.max(0, draft.step - 1); persist(); renderStep(); $("step-title").focus(); });
  $("next").addEventListener("click", () => { draft.step = Math.min(5, draft.step + 1); persist(); renderStep(); $("step-title").focus(); });
  if (draft.step > 0) showWizard();
})();
