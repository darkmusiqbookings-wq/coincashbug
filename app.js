function requireAuth() {
  const u = DB.getCurrentUser();
  if (!u) { window.location.href = 'index.html'; return null; }
  return u;
}

function logout() {
  DB.setCurrentUser(null);
  window.location.href = 'index.html';
}

function formatMoney(amount) {
  return parseFloat(amount || 0).toLocaleString('pt-MZ') + ' MZN';
}

function showToast(msg, type = 'success') {
  const existing = document.getElementById('_toast');
  if (existing) existing.remove();

  const colors = { success: '#00C853', error: '#ef4444', info: '#f59e0b' };
  const icons  = { success: '✓', error: '✕', info: '!' };
  const color  = colors[type] || colors.success;
  const icon   = icons[type]  || icons.success;

  const toast = document.createElement('div');
  toast.id = '_toast';
  toast.style.cssText = `
    position: fixed; bottom: 90px; left: 50%; transform: translateX(-50%) translateY(20px);
    background: #1c1c1c; color: #fff; padding: 14px 22px;
    border-radius: 30px; border-left: 4px solid ${color};
    font-size: 0.95rem; font-weight: bold; z-index: 99999;
    box-shadow: 0 8px 32px rgba(0,0,0,0.5);
    display: flex; align-items: center; gap: 10px;
    opacity: 0; transition: all 0.3s ease; max-width: 90vw;
  `;
  toast.innerHTML = `<span style="background:${color};color:#000;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:0.75rem;flex-shrink:0">${icon}</span>${msg}`;
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
  });
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-50%) translateY(20px)';
    setTimeout(() => toast.remove(), 400);
  }, 3500);
}

// Repsol style UI builders
window.changeLanguage = function(lang) {
  if (lang === 'pt') {
    document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; domain=" + location.hostname + "; path=/;";
  } else {
    document.cookie = "googtrans=/pt/en; path=/";
    document.cookie = "googtrans=/pt/en; domain=" + location.hostname + "; path=/";
  }
  window.location.reload();
};

function buildTopbar(title, lang = true) {
  const isEn = document.cookie.includes('googtrans=/pt/en');
  return `
    <div class="topbar">
      <div class="topbar-logo">${title}</div>
      ${lang ? `
      <div class="topbar-lang">
        <span class="${!isEn ? 'active' : ''}" onclick="changeLanguage('pt')" style="cursor:pointer">PT</span> / 
        <span class="${isEn ? 'active' : ''}" onclick="changeLanguage('en')" style="cursor:pointer">EN</span>
      </div>` : '<div></div>'}
      <div id="google_translate_element" style="display:none;"></div>
    </div>
  `;
}

function buildBottomNav(active) {
  const tabs = [
    { id: 'index', icon: '🏠', label: 'Início', link: 'dashboard.html' },
    { id: 'history', icon: '🕒', label: 'Histórico', link: 'historico.html' },
    { id: 'team', icon: '👥', label: 'Equipe', link: 'equipe.html' },
    { id: 'profile', icon: '👤', label: 'Perfil', link: 'perfil.html' }
  ];

  return `
    <div class="tab-bar">
      ${tabs.map(t => `
        <a href="${t.link}" class="tab-item ${active === t.id ? 'active' : ''}">
          <span class="tab-icon">${t.icon}</span>
          <span>${t.label}</span>
        </a>
      `).join('')}
    </div>
  `;
}

// Prova Social Fake (como solicitado)
function initSocialProof() {
  const div = document.createElement('div');
  div.className = 'social-proof';
  div.innerHTML = `
    <div class="sp-icon">🔔</div>
    <div class="sp-text" id="sp-content"></div>
  `;
  document.body.appendChild(div);

  function trigger() {
    const isLive = Math.random() > 0.7;
    const content = document.getElementById('sp-content');
    const icon = div.querySelector('.sp-icon');

    if (isLive) {
      content.innerHTML = `<strong>${Math.floor(Math.random() * 80) + 180} pessoas</strong> estão investindo agora`;
      icon.innerHTML = '👥';
    } else {
      const p = SOCIAL_PROOF[Math.floor(Math.random() * SOCIAL_PROOF.length)];
      if (p.type === 'invest') {
        content.innerHTML = `<strong>${p.name}</strong> acabou de investir ${formatMoney(p.amount)}`;
        icon.innerHTML = '💰';
      } else {
        content.innerHTML = `<strong>${p.name}</strong> retirou ${formatMoney(p.amount)} com sucesso`;
        icon.innerHTML = '✅';
      }
    }

    div.classList.add('show');
    setTimeout(() => div.classList.remove('show'), 3500);
    setTimeout(trigger, Math.floor(Math.random() * 15000) + 10000); // 10 a 25 segundos
  }
  
  setTimeout(trigger, 3000); // Primeira notificação em 3 segundos
}

// Inicializa a prova social em todas as páginas, exceto login/registro
document.addEventListener('DOMContentLoaded', () => {
  // Google Translate injection
  const script = document.createElement('script');
  script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  document.head.appendChild(script);

  window.googleTranslateElementInit = function() {
    new google.translate.TranslateElement({pageLanguage: 'pt', includedLanguages: 'pt,en', autoDisplay: false}, 'google_translate_element');
  };

  const path = window.location.pathname;
  const isAuthPage = path.endsWith('index.html') || path.endsWith('register.html') || path.endsWith('admin.html') || path === '/';
  if (!isAuthPage) {
    // Provas sociais removidas a pedido do usuário
    // initSocialProof();
  }
});
