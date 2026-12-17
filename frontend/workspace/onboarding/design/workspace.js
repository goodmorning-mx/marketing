(() => {
  const endpoint = "/workspace/onboarding";
  const status = document.querySelector("#workspace-design-status");
  const fallback = document.querySelector("#workspace-design-fallback");
  let saved;
  let capture;
  let timer;
  let writing = Promise.resolve(true);
  let conflicted = false;
  let brandValidator;

  function report(message) {
    status.textContent = message;
    fallback.hidden = false;
  }

  async function submit(options) {
    if (conflicted) return false;
    try {
      const draft = capture(saved.draft, options);
      if (JSON.stringify(draft) === JSON.stringify(saved.draft)) return true;
      status.textContent = "Saving company setup…";
      const response = await window.GMAuth.request(endpoint, {
        method: "PUT",
        body: JSON.stringify({ revision: saved.revision, draft })
      });
      if (response.status === 409 || response.status === 412) {
        conflicted = true;
        report("Another session updated company setup. This tab still has your edits. Open the existing setup separately to compare before reloading.");
        return false;
      }
      if (!response.ok) throw new Error("Company setup write failed");
      saved = await response.json();
      status.textContent = "Progress saved";
      return true;
    } catch {
      report("Could not save. Your edits are still here. Use Save progress to try again.");
      return false;
    }
  }

  function flush(options) {
    clearTimeout(timer);
    writing = writing.then(() => submit(options));
    return writing;
  }

  async function chat(message, previousQuestion) {
    if (!await flush({ chat: true })) throw new Error("Save company setup first.");
    const response = await window.GMAuth.request(endpoint + "/chat", {
      method: "POST",
      body: JSON.stringify({ revision: saved.revision, message, previous_question: previousQuestion })
    });
    if (response.status === 412) {
      conflicted = true;
      report("Another session updated company setup. The assistant needs the latest draft.");
    }
    if (!response.ok) throw new Error("The assistant could not reply. Your message is still here.");
    saved = await response.json();
    return saved;
  }

  async function saveLogo(file) {
    if (!brandValidator) throw new Error("Could not load the current brand assets. Reload before saving a logo.");
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const response = await window.GMAuth.request("/workspace/brand-assets", {
      method: "PUT",
      headers: { "If-Match": brandValidator },
      body: JSON.stringify({
        logo_action: "replace", logo_media_type: file.type, logo_base64: dataUrl.split(",", 2)[1]
      })
    });
    if (response.status === 412) throw new Error("Brand assets changed in another session. Reload before replacing the logo.");
    if (!response.ok) throw new Error("Could not save the logo to your workspace. Choose a supported logo and try again.");
    brandValidator = response.headers.get("ETag");
  }

  async function load() {
    const { identity } = window.GMAuth;
    if (!identity.roles.includes("owner") || !identity.permissions.includes("marketing:write")) {
      report("Company setup is available to workspace owners.");
      return;
    }
    try {
      const [draft, design, appearance] = await Promise.all([
        window.GMAuth.request(endpoint),
        fetch("/onboarding-preview/next/", { credentials: "same-origin" }),
        window.GMAuth.request("/workspace/brand-assets").catch(() => null)
      ]);
      if (!draft.ok || !design.ok) throw new Error("Could not load onboarding");
      saved = await draft.json();
      const page = new DOMParser().parseFromString(await design.text(), "text/html");
      const onboarding = page.querySelector("#gm-proto");
      if (!onboarding) throw new Error("Could not load onboarding design");
      document.body.append(onboarding);
      brandValidator = appearance?.ok ? appearance.headers.get("ETag") : null;
      let initialLogo = null;
      if (appearance?.ok && (await appearance.json()).assets?.logo) {
        const logo = await window.GMAuth.request("/workspace/brand-assets/logo").catch(() => null);
        if (logo?.ok) initialLogo = new File([await logo.blob()], "brand-logo.png", { type: "image/png" });
      }
      window.GMWorkspaceOnboarding = {
        initialDraft: saved.draft,
        initialLogo,
        saveLogo,
        bind: callback => { capture = callback; },
        schedule() {
          clearTimeout(timer);
          timer = setTimeout(() => flush(), 450);
        },
        flush,
        chat
      };
      const script = document.createElement("script");
      script.src = "/onboarding-preview/next/design.js";
      script.onerror = () => { onboarding.remove(); report("The new setup could not load."); };
      document.head.append(script);
      status.textContent = "";
      fallback.hidden = true;
    } catch {
      report("The new company setup could not load.");
    }
  }

  if (window.GMAuth?.identity) load();
  else document.addEventListener("goodmarketing:account-ready", load, { once: true });
})();
