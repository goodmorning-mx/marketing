(() => {
  const header = document.querySelector("[data-site-header]");
  if (!header) return;

  header.innerHTML = `
    <a class="brand" href="/" aria-label="GoodMarketing home" data-aria-en="GoodMarketing home" data-aria-es="Inicio de GoodMarketing">
      <img class="brand-logo" src="/assets/brand/goodmarketing-logo.png?v=goodmarketing-logo-2" alt="">
      <span class="brand-copy">
        <span class="brand-name">GoodMarketing</span>
        <span class="brand-byline" data-i18n data-en="a GoodMorning.MX product" data-es="un producto de GoodMorning.MX">a GoodMorning.MX product</span>
      </span>
    </a>
    <div class="nav-right">
      <nav aria-label="Main navigation" data-aria-en="Main navigation" data-aria-es="Navegación principal">
        <a href="/learn-more/" data-i18n data-en="Learn More" data-es="Conoce más">Learn More</a>
        <a href="/pricing/" data-i18n data-en="Pricing" data-es="Precios">Pricing</a>
        <a href="/coming-soon/" data-i18n data-en="Coming Soon" data-es="Próximamente">Coming Soon</a>
        <a class="nav-cta" href="/login/?next=/workspace/" data-i18n data-en="Sign in" data-es="Iniciar sesión">Sign in</a>
      </nav>
      <div class="language-switch" role="group" aria-label="Language" data-aria-en="Language" data-aria-es="Idioma">
        <button type="button" lang="en" data-language="en" aria-pressed="true" aria-label="English">EN</button>
        <button type="button" lang="es" data-language="es" aria-pressed="false" aria-label="Español">ES</button>
      </div>
    </div>
  `;

  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
    const signIn = header.querySelector(".nav-cta");
    signIn.href = new URL(signIn.getAttribute("href"), "https://dev.marketing.goodmorning.mx").href;
  }

  const path = location.pathname.replace(/\/index\.html$/, "/");
  header.querySelectorAll("nav a").forEach(link => {
    if (link.getAttribute("href") === path) link.setAttribute("aria-current", "page");
  });
})();
