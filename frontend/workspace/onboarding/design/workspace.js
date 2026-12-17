(() => {
  const endpoint = "/workspace/onboarding";
  const status = document.querySelector("#workspace-design-status");
  const fallback = document.querySelector("#workspace-design-fallback");
  let saved;
  let capture;
  let timer;
  let writing = Promise.resolve(true);
  let conflicted = false;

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

  async function load() {
    const { identity } = window.GMAuth;
    if (!identity.roles.includes("owner") || !identity.permissions.includes("marketing:write")) {
      report("Company setup is available to workspace owners.");
      return;
    }
    try {
      const [draft, design] = await Promise.all([
        window.GMAuth.request(endpoint),
        fetch("/onboarding-preview/next/", { credentials: "same-origin" })
      ]);
      if (!draft.ok || !design.ok) throw new Error("Could not load onboarding");
      saved = await draft.json();
      const page = new DOMParser().parseFromString(await design.text(), "text/html");
      const onboarding = page.querySelector("#gm-proto");
      if (!onboarding) throw new Error("Could not load onboarding design");
      document.body.append(onboarding);
      window.GMWorkspaceOnboarding = {
        initialDraft: saved.draft,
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
