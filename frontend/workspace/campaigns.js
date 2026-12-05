(() => {
  const api = () => window.GMAuth;
  const request = (path, options) => api().request(path, options);
  const es = () => document.documentElement.lang === "es";
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const date = (value) => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
    const parsed = new Date(`${value}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? "" : new Intl.DateTimeFormat(document.documentElement.lang === "es" ? "es-MX" : "en-US", { dateStyle: "medium" }).format(parsed);
  };
  async function list() {
    const response = await request("/workspace/campaigns");
    if (!response.ok) throw new Error("Campaigns could not be loaded.");
    return (await response.json()).campaigns;
  }
  const detailUrl = (id) => `/workspace/campaigns/detail/?id=${encodeURIComponent(id)}`;
  const statusLabel = (campaign) => campaign.archived_at
    ? (es() ? "ARCHIVADA" : "ARCHIVED")
    : campaign.status === "draft" ? (es() ? "BORRADOR" : "DRAFT") : esc(campaign.status || (es() ? "BORRADOR" : "DRAFT"));
  const frequencyLabel = (frequency) => {
    const labels = es() ? { low: "Baja", medium: "Media", high: "Alta" } : { low: "Low", medium: "Medium", high: "High" };
    return labels[frequency] || frequency || (es() ? "No disponible" : "Unavailable");
  };
  let savedCampaignConfirmationId = null;
  let deletedCampaignId = null;
  function campaignCard(campaign) {
    const windowText = campaign.start_date && campaign.end_date ? `${date(campaign.start_date)} – ${date(campaign.end_date)}` : "";
    return `<article class="campaign-list-item"><div class="campaign-list-copy"><div class="campaign-list-title"><div><span class="status-pill">${statusLabel(campaign)}</span><h3>${esc(campaign.name)}</h3></div><span class="campaign-window">${esc(windowText)}</span></div><p>${esc(campaign.objective || "")}</p><div class="campaign-list-bottom"><span>${campaign.duration_days ? `${campaign.duration_days} ${es() ? "días" : "days"} · ${esc(frequencyLabel(campaign.posting_frequency))}` : (es() ? "Duración y frecuencia no disponibles" : "Duration and frequency unavailable")}</span><a class="secondary-link" href="${detailUrl(campaign.id)}">${es() ? "Abrir campaña" : "Open campaign"}</a></div></div></article>`;
  }
  async function renderList(campaigns) {
    const host = document.querySelector("#campaign-list-items");
    if (!host) return;
    const status = document.querySelector("#campaign-list-status");
    try {
      if (campaignsLoadFailed) throw new Error("list unavailable");
      host.innerHTML = campaigns.map(campaignCard).join("") || `<p>${es() ? "Aún no hay campañas guardadas. Inicia una campaña para crear tu primer plan." : "No saved campaigns yet. Start a campaign to create your first plan."}</p>`;
      status.textContent = es() ? `${campaigns.length} campaña${campaigns.length === 1 ? "" : "s"} guardada${campaigns.length === 1 ? "" : "s"}` : `${campaigns.length} saved campaign${campaigns.length === 1 ? "" : "s"}`;
    } catch { status.textContent = es() ? "No se pudieron cargar las campañas. Recarga para intentarlo de nuevo." : "Campaigns could not be loaded. Reload to try again."; }
  }
  async function renderOverview(campaigns) {
    const host = document.querySelector("#saved-campaign-summary");
    if (!host) return;
    try {
      if (campaignsLoadFailed) throw new Error("list unavailable");
      const open = campaigns.filter((campaign) => !campaign.archived_at);
      const recent = open[0];
      const recentPlan = recent ? recent.is_dev_demo
        ? `<p class="subtle-link">${es() ? "Ejemplo: " : "Example: "}${esc(recent.name)}</p>`
        : `<a class="subtle-link" href="${detailUrl(recent.id)}">${es() ? "Abrir " : "Open "}${esc(recent.name)}</a>`
        : `<p>${es() ? "Aún no hay planes guardados." : "No saved campaign plans yet."}</p>`;
      host.innerHTML = `<p>${es() ? `${open.length} campaña${open.length === 1 ? "" : "s"} abierta${open.length === 1 ? "" : "s"}` : `${open.length} open saved campaign${open.length === 1 ? "" : "s"}`}</p>${recentPlan}`;
    } catch { host.textContent = es() ? "Los planes guardados no están disponibles." : "Saved campaign plans are unavailable."; }
  }
  async function renderDetail() {
    const host = document.querySelector("#campaign-detail-content");
    if (!host) return;
    const id = new URLSearchParams(location.search).get("id");
    if (!id || !/^[1-9]\d{0,9}$/.test(id)) { host.textContent = es() ? "Esta campaña no está disponible." : "This campaign is unavailable."; return; }
    if (deletedCampaignId === id) {
      host.replaceChildren();
      const notice = document.createElement("p"); notice.setAttribute("role", "status"); notice.textContent = es() ? "Borrador eliminado." : "Draft deleted.";
      const link = document.createElement("a"); link.className = "secondary-link"; link.href = "/workspace/campaigns/"; link.textContent = es() ? "Ver todas las campañas" : "View all campaigns";
      host.append(notice, link);
      return;
    }
    try {
      const response = await request(`/workspace/campaigns/${encodeURIComponent(id)}`);
      if (!response.ok) throw new Error();
      const campaign = (await response.json()).campaign;
      const text = es() ? {
        archived: "ARCHIVADA", draft: "BORRADOR", noObjective: "No se guardó un objetivo.", platforms: "Plataformas", none: "Ninguna seleccionada", duration: "Duración", days: "días", frequency: "Frecuencia de publicación", dates: "Fechas de campaña", unavailable: "No disponible", calendar: "Ver calendario de campaña", edit: "Editar plan", archive: "Archivar campaña", stale: "Esta campaña cambió. Recarga antes de archivarla.", failed: "No se pudo archivar la campaña.", offline: "No se pudo conectar con el espacio. No se confirmó el archivo de la campaña.",
        deleteDraft: "Eliminar borrador", confirmDelete: "¿Eliminar este borrador de campaña? Esta acción no se puede deshacer.", confirmDeleteAction: "Sí, eliminar borrador", cancelDelete: "Cancelar", deleting: "Eliminando borrador…", deleted: "Borrador eliminado.", deleteStale: "Esta campaña cambió. Recarga antes de eliminarla.", deleteConflict: "Este borrador ya no se puede eliminar porque tiene contenido activo o historial de revisión, aprobación o publicación. Recarga para ver su estado actual.", deleteUnavailable: "Quita los borradores de contenido que queden antes de eliminar este plan. Se conservan los planes con historial de revisión, aprobación o publicación.", deleteFailed: "No se pudo eliminar el borrador.", deleteOffline: "No se pudo conectar con el espacio. No se confirmó la eliminación del borrador.", allCampaigns: "Ver todas las campañas."
      } : {
        archived: "ARCHIVED", draft: "DRAFT", noObjective: "No objective saved.", platforms: "Platforms", none: "None selected", duration: "Duration", days: "days", frequency: "Posting frequency", dates: "Campaign dates", unavailable: "Unavailable", calendar: "View campaign calendar", edit: "Edit plan", archive: "Archive campaign", stale: "This campaign changed. Reload before archiving.", failed: "Could not archive the campaign.", offline: "Could not reach the workspace. Your campaign was not confirmed as archived.",
        deleteDraft: "Delete draft", confirmDelete: "Delete this campaign draft? This action cannot be undone.", confirmDeleteAction: "Delete draft", cancelDelete: "Cancel", deleting: "Deleting draft…", deleted: "Draft deleted.", deleteStale: "This campaign changed. Reload before deleting it.", deleteConflict: "This draft can no longer be deleted because it has active content or review, approval, or delivery history. Reload to see its current state.", deleteUnavailable: "Remove any remaining content drafts before deleting this plan. Plans with review, approval, or delivery history are kept.", deleteFailed: "Could not delete the draft.", deleteOffline: "Could not reach the workspace. Deletion was not confirmed.", allCampaigns: "View all campaigns."
      };
      const frequency = campaign.posting_frequency ? frequencyLabel(campaign.posting_frequency) : text.unavailable;
      host.innerHTML = `<p class="eyebrow">${statusLabel(campaign)}</p><h1>${esc(campaign.name)}</h1><p>${esc(campaign.objective || text.noObjective)}</p><dl><dt>${text.platforms}</dt><dd>${esc((campaign.platforms || []).map((p) => es() ? ({ facebook: "Facebook", instagram: "Instagram" }[p] || p) : p).join(", ") || text.none)}</dd><dt>${text.duration}</dt><dd>${campaign.duration_days ? `${campaign.duration_days} ${text.days}` : text.unavailable}</dd><dt>${text.frequency}</dt><dd>${esc(frequency)}</dd><dt>${text.dates}</dt><dd>${campaign.start_date && campaign.end_date ? `${date(campaign.start_date)} – ${date(campaign.end_date)}` : text.unavailable}</dd></dl><a class="secondary-link" href="/workspace/calendar/?campaign_id=${encodeURIComponent(campaign.id)}">${text.calendar}</a><a class="secondary-link" href="/workspace/new-campaign/?id=${encodeURIComponent(campaign.id)}">${text.edit}</a>${campaign.archived_at ? "" : `<button type="button" id="archive-campaign">${text.archive}</button>`}${campaign.can_delete_draft ? `<button type="button" id="delete-campaign" class="campaign-delete-button" aria-controls="campaign-delete-confirmation" aria-expanded="false">${text.deleteDraft}</button><div id="campaign-delete-confirmation" class="campaign-delete-confirmation" role="group" aria-label="${text.confirmDelete}" hidden><p>${text.confirmDelete}</p><div><button type="button" id="confirm-delete-campaign" class="campaign-delete-confirm-button">${text.confirmDeleteAction}</button><button type="button" id="cancel-delete-campaign" class="secondary-link">${text.cancelDelete}</button></div></div>` : campaign.status === "draft" && !campaign.archived_at ? `<p class="campaign-delete-note">${text.deleteUnavailable}</p>` : ""}<p id="campaign-detail-status" role="status"></p>`;
      try {
        const confirmation = JSON.parse(sessionStorage.getItem("gm-campaign-navigation-status") || "null");
        if (confirmation?.workspace === api().identity.organization_id && confirmation.id === String(campaign.id) && confirmation.path === "/workspace/campaigns/detail/" && confirmation.message === "saved") {
          sessionStorage.removeItem("gm-campaign-navigation-status");
          savedCampaignConfirmationId = String(campaign.id);
        }
      } catch {}
      if (savedCampaignConfirmationId === String(campaign.id)) {
        const notice = document.createElement("p"); notice.id = "campaign-save-confirmation"; notice.setAttribute("role", "status"); notice.textContent = es() ? "Se guardó el borrador de campaña." : "Campaign draft saved."; host.prepend(notice);
      }
      const archive = host.querySelector("#archive-campaign");
      archive?.addEventListener("click", async () => {
        archive.disabled = true;
        const etag = response.headers.get("ETag");
        let result;
        try { result = await request(`/workspace/campaigns/${encodeURIComponent(campaign.id)}/archive`, { method: "POST", headers: { "If-Match": etag } }); }
        catch { host.querySelector("#campaign-detail-status").textContent = text.offline; archive.disabled = false; return; }
        if (result.ok) location.reload();
        else { host.querySelector("#campaign-detail-status").textContent = result.status === 412 ? text.stale : text.failed; archive.disabled = false; }
      });
      const deleteDraft = host.querySelector("#delete-campaign");
      const confirmation = host.querySelector("#campaign-delete-confirmation");
      const confirmDelete = host.querySelector("#confirm-delete-campaign");
      const cancelDelete = host.querySelector("#cancel-delete-campaign");
      deleteDraft?.addEventListener("click", () => { confirmation.hidden = false; deleteDraft.setAttribute("aria-expanded", "true"); confirmDelete.focus(); });
      cancelDelete?.addEventListener("click", () => { confirmation.hidden = true; deleteDraft.setAttribute("aria-expanded", "false"); deleteDraft.focus(); });
      confirmDelete?.addEventListener("click", async () => {
        deleteDraft.disabled = true; confirmDelete.disabled = true; cancelDelete.disabled = true;
        host.querySelector("#campaign-detail-status").textContent = text.deleting;
        let result;
        try { result = await request(`/workspace/campaigns/${encodeURIComponent(campaign.id)}`, { method: "DELETE", headers: { "If-Match": response.headers.get("ETag") || "" } }); }
        catch { host.querySelector("#campaign-detail-status").textContent = text.deleteOffline; deleteDraft.disabled = false; confirmDelete.disabled = false; cancelDelete.disabled = false; return; }
        if (result.ok) { deletedCampaignId = String(campaign.id); renderDetail(); return; }
        const message = result.status === 412 ? text.deleteStale : result.status === 409 ? text.deleteConflict : text.deleteFailed;
        host.querySelector("#campaign-detail-status").textContent = message;
        deleteDraft.disabled = false; confirmDelete.disabled = false; cancelDelete.disabled = false;
      });
    } catch { host.textContent = es() ? "Esta campaña no está disponible." : "This campaign is unavailable."; }
  }
  let campaignsCache = [], campaignsLoadFailed = false;
  let calendarUpdate = null;
  document.addEventListener("goodmarketing:account-ready", async () => {
    try { campaignsCache = await list(); campaignsLoadFailed = false; }
    catch { campaignsCache = []; campaignsLoadFailed = true; }
    if (document.querySelector("#campaign-calendar-filter")) {
      const filter = document.querySelector("#campaign-calendar-filter");
      campaignsCache.forEach((campaign) => filter.add(new Option(campaign.name, campaign.id)));
      const id = new URLSearchParams(location.search).get("campaign_id");
        if (id) {
        filter.value = id;
        if (!campaignsCache.some((campaign) => String(campaign.id) === id)) {
          const invalid = new Option(es() ? "Campaña no disponible" : "Campaign unavailable", id); invalid.selected = true; filter.add(invalid);
        }
      }
      let selectionVersion = 0;
      const update = async () => {
        const version = ++selectionVersion;
        const selected = campaignsCache.find((campaign) => String(campaign.id) === filter.value);
        const demo = document.querySelector(".calendar-page-panel"), empty = document.querySelector("#campaign-calendar-empty");
        const notice = document.querySelector("#calendar-demo-notice");
        if (selected || (!filter.value && !campaignsLoadFailed)) {
          demo.hidden = true; notice.hidden = true; empty.hidden = false;
          empty.innerHTML = `<h2>${esc(selected?.name || (es() ? "Publicaciones programadas" : "Campaign deliveries"))}</h2>`;
          const detail = document.createElement("div");
          empty.append(detail);
          detail.textContent = es() ? "Cargando publicaciones…" : "Loading deliveries…";
          try {
            const result = await window.GMDelivery.load(selected?.id);
            if (version !== selectionVersion) return;
            if (result.deliveries.length) detail.replaceChildren(window.GMDelivery.rows(result.deliveries, update));
            else detail.textContent = es() ? "No hay eventos programados para esta campaña." : "No scheduled events for this campaign.";
          } catch {
            if (version === selectionVersion) detail.textContent = es() ? "Estado de publicación no disponible." : "Delivery status is unavailable.";
          }
        }
        else if (filter.value || campaignsLoadFailed && new URLSearchParams(location.search).has("campaign_id")) { demo.hidden = true; notice.hidden = true; empty.hidden = false; empty.textContent = es() ? "Esta campaña no está disponible." : "This campaign is unavailable."; }
        else { demo.hidden = false; notice.hidden = false; empty.hidden = true; }
      };
      filter.addEventListener("change", update); calendarUpdate = update; update();
    }
    renderList(campaignsCache); renderOverview(campaignsCache); renderDetail();
  });
  document.addEventListener("goodmarketing:language-change", () => {
    if (!window.GMAuth) return;
    renderList(campaignsCache); renderOverview(campaignsCache); renderDetail(); calendarUpdate?.();
  });
})();
