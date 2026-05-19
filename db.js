// COIN CASH — Motor de Dados (Supabase Integration)
const SUPABASE_URL = 'https://orvpqwttjwtdzpjngzgx.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9ydnBxd3R0and0ZHpwam5nemd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgyMzE4MjksImV4cCI6MjA5MzgwNzgyOX0.7FoR5M4Y9prpDU3yMh4xWNZipyi-YLTdp1oll5Sxd1k';

const DB = {
  cache: { users:[], deposits:[], withdrawals:[], tasks_done:[], investments:[], notifications:[], messages:[] },
  _messagesLoaded: false,
  supabase: null,

  saveLocal() {
    // Apenas guardamos no local dados menores não essenciais pro DB
    const localData = { 
      tasks_done: this.cache.tasks_done, 
      investments: this.cache.investments, 
      notifications: this.cache.notifications
      // messages agora estao no Supabase — nao guardamos no local
    };
    localStorage.setItem('cv_db_cache', JSON.stringify(localData));
  },

  async loadSupabaseScript() {
    return new Promise((resolve) => {
      if (window.supabase) return resolve();
      const script = document.createElement('script');
      script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
      script.onload = resolve;
      document.head.appendChild(script);
    });
  },

  async init() {
    await this.loadSupabaseScript();
    this.supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

    // Carrega dados menores do LocalStorage
    const cached = localStorage.getItem('cv_db_cache');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        this.cache.tasks_done = parsed.tasks_done || [];
        this.cache.investments = parsed.investments || [];
        this.cache.notifications = parsed.notifications || [];
      } catch(e) {}
    }

    // Busca Users, Deposits, Withdrawals e Messages da nuvem
    try {
      const [uRes, dRes, wRes, mRes] = await Promise.all([
        this.supabase.from('users').select('*'),
        this.supabase.from('deposits').select('*'),
        this.supabase.from('withdrawals').select('*'),
        this.supabase.from('messages').select('*').order('created_at', { ascending: true })
      ]);

      if (uRes.error) console.error("Supabase Users Error:", uRes.error);
      if (dRes.error) console.error("Supabase Deposits Error:", dRes.error);
      if (wRes.error) console.error("Supabase Withdrawals Error:", wRes.error);
      if (mRes.error) console.error("Supabase Messages Error:", mRes.error);

      this.cache.users = uRes.data || [];
      this.cache.deposits = (dRes.data || []).map(d => ({ ...d, userId: d.user_id, createdAt: d.date, method: d.method || 'outro', proof: d.receipt_image }));
      this.cache.withdrawals = (wRes.data || []).map(w => ({ ...w, userId: w.user_id, createdAt: w.date }));
      this.cache.messages = (mRes.data || []).map(m => ({ ...m, userId: m.user_id, createdAt: m.created_at }));
      this._messagesLoaded = true;

    } catch(err) {
      console.error('Falha de conexão com Supabase:', err);
      alert('Erro de conexão com o servidor na nuvem. Verifique sua internet.');
    }

    // Busca Investments — tabela pode ainda não existir no Supabase
    try {
      const iRes = await this.supabase.from('investments').select('*').order('purchased_at', { ascending: true });
      if (!iRes.error) {
        this.cache.investments = (iRes.data || []).map(i => ({
          ...i, userId: i.user_id, packageId: i.package_id, createdAt: i.purchased_at
        }));
        // Migração automática do localStorage para Supabase
        try {
          const oldRaw = localStorage.getItem('cv_db_cache');
          if (oldRaw) {
            const oldParsed = JSON.parse(oldRaw);
            const localInvs = oldParsed.investments || [];
            for (const localInv of localInvs) {
              if (!localInv.userId) continue;
              const exists = this.cache.investments.find(ci => ci.userId == localInv.userId && ci.packageId == localInv.packageId);
              if (!exists) {
                const dbInv = {
                  user_id: localInv.userId, package_id: localInv.packageId, name: localInv.name,
                  investment: localInv.investment, return_total: localInv.returnTotal || localInv.investment * 3.01,
                  days: localInv.days || 40, claimed_days: localInv.claimed_days || 0,
                  last_claim: localInv.last_claim || null, status: localInv.status || 'active',
                  purchased_at: localInv.created_at || new Date(Date.now() - ((localInv.claimed_days || 0) * 86400000)).toISOString()
                };
                const { data: mg } = await this.supabase.from('investments').insert([dbInv]).select().single();
                if (mg) this.cache.investments.push({ ...mg, userId: mg.user_id, packageId: mg.package_id, createdAt: mg.purchased_at });
              }
            }
            if (localInvs.length > 0) { oldParsed.investments = []; localStorage.setItem('cv_db_cache', JSON.stringify(oldParsed)); }
          }
        } catch(mig) { console.warn('Migração opcional falhou:', mig); }
      } else {
        console.warn('Tabela investments não encontrada — usando localStorage:', iRes.error.message);
      }
    } catch(iErr) {
      console.warn('Investments não carregados:', iErr);
    }

    console.log('✅ COIN CASH — Supabase DB inicializado.');
  },



  getUsers() { return this.cache.users; },
  getUser(id) { return this.cache.users.find(u => u.id == id); },
  getUserByPhone(p) { return this.cache.users.find(u => u.phone == p); },

  async createUser(data) {
    const nu = {
      name: data.name, phone: data.phone, password: data.password, role: 'client',
      referral_code: 'CC' + Math.random().toString(36).substr(2,6).toUpperCase(),
      balance: 0, referred_by: data.referred_by || null, vip: 0,
      accounts: { emola: '', bep20: '', mpesa: '' }
    };
    
    const { data: inserted, error } = await this.supabase.from('users').insert([nu]).select().single();
    if (error) {
      console.error('Erro ao criar user:', error);
      alert('Erro ao criar usuário na nuvem.');
      return null;
    }
    
    this.cache.users.push(inserted);
    return inserted;
  },

  async updateUser(id, data) {
    const idx = this.cache.users.findIndex(u => u.id == id);
    if (idx >= 0) {
      if (data.balance !== undefined) data.balance = parseFloat(data.balance);
      
      const { data: updated, error } = await this.supabase.from('users').update(data).eq('id', id).select().single();
      if (!error && updated) {
        this.cache.users[idx] = updated;
        return updated;
      } else {
        console.error('Update user fail:', error);
        // Lançar erro para que o caller saiba que a gravação falhou
        // Isto evita que o saldo seja deduzido localmente sem ser salvo no servidor
        throw new Error('Falha ao atualizar utilizador no servidor: ' + (error?.message || 'erro desconhecido'));
      }
    } else {
      throw new Error('Utilizador não encontrado no cache: ' + id);
    }
  },

  getDeposits() { return this.cache.deposits; },
  async addDeposit(dep) {
    // dep tem: userId, amount, receipt_image
    // o supabase espera user_id em vez de userId, então vamos mapear
    const dbDep = {
      user_id: dep.userId,
      amount: dep.amount,
      method: dep.method || 'outro',
      receipt_image: dep.proof || dep.receipt_image,
      status: 'pending'
    };

    const { data: inserted, error } = await this.supabase.from('deposits').insert([dbDep]).select().single();
    if (error) { console.error('Add Deposit Fail:', error); return null; }
    
    // Mapear de volta pro formato do cache antigo se precisar, ou apenas usar snake_case
    inserted.userId = inserted.user_id; 
    inserted.createdAt = inserted.date;
    this.cache.deposits.push(inserted);
    return inserted;
  },
  async updateDeposit(id, data) {
    const { data: updated, error } = await this.supabase.from('deposits').update(data).eq('id', id).select().single();
    if (!error && updated) {
      const idx = this.cache.deposits.findIndex(d => d.id == id);
      if (idx >= 0) {
        updated.userId = updated.user_id;
        updated.createdAt = updated.date;
        this.cache.deposits[idx] = updated;
      }
      return updated;
    } else {
      console.error('Update deposit fail:', error);
      throw new Error('Falha ao atualizar depósito no servidor: ' + (error?.message || 'erro desconhecido'));
    }
  },

  getWithdrawals() { return this.cache.withdrawals; },
  async addWithdrawal(wd) {
    const dbWd = {
      user_id: wd.userId,
      amount: wd.amount,
      method: wd.method,
      account: wd.account,
      status: 'pending'
    };

    const { data: inserted, error } = await this.supabase.from('withdrawals').insert([dbWd]).select().single();
    if (error) {
      console.error('Add Withdrawal Fail:', error);
      throw new Error('Falha ao registar saque no servidor: ' + (error?.message || 'erro desconhecido'));
    }

    inserted.userId = inserted.user_id;
    inserted.createdAt = inserted.date;
    this.cache.withdrawals.push(inserted);
    return inserted;
  },
  async updateWithdrawal(id, data) {
    const { data: updated, error } = await this.supabase.from('withdrawals').update(data).eq('id', id).select().single();
    if (!error && updated) {
      const idx = this.cache.withdrawals.findIndex(w => w.id == id);
      if (idx >= 0) {
        updated.userId = updated.user_id;
        updated.createdAt = updated.date;
        this.cache.withdrawals[idx] = updated;
      }
      return updated;
    } else {
      console.error('Update withdrawal fail:', error);
      throw new Error('Falha ao atualizar saque no servidor: ' + (error?.message || 'erro desconhecido'));
    }
  },

  getNotifications(userId) { return this.cache.notifications.filter(n => n.userId == userId); },
  async addNotification(n) {
    this.cache.notifications.push({ ...n, id: Date.now(), created_at: new Date().toISOString() });
    this.saveLocal();
  },
  markNotifRead(id) {
    const idx = this.cache.notifications.findIndex(n => n.id == id);
    if (idx >= 0) { this.cache.notifications[idx].read = true; this.saveLocal(); }
  },

  getMessages(userId) { return this.cache.messages ? this.cache.messages.filter(m => m.userId == userId) : []; },
  getAllMessages() { return this.cache.messages || []; },
  async addMessage(msg) {
    if (!this.cache.messages) this.cache.messages = [];
    const dbMsg = {
      user_id: msg.userId,
      sender: msg.sender,
      text: msg.text
    };
    const { data: inserted, error } = await this.supabase.from('messages').insert([dbMsg]).select().single();
    if (error) {
      console.error('Erro ao enviar mensagem:', error);
      // Fallback local
      this.cache.messages.push({ ...msg, id: Date.now(), createdAt: new Date().toISOString() });
      return;
    }
    inserted.userId = inserted.user_id;
    inserted.createdAt = inserted.created_at;
    this.cache.messages.push(inserted);
  },
  async refreshMessages() {
    try {
      const { data, error } = await this.supabase.from('messages').select('*').order('created_at', { ascending: true });
      if (!error && data) {
        this.cache.messages = data.map(m => ({ ...m, userId: m.user_id, createdAt: m.created_at }));
      }
    } catch(e) {}
  },

  getTasksDone(userId) { return this.cache.tasks_done.filter(t => t.userId == userId); },
  async addTaskDone(t) {
    this.cache.tasks_done.push({ ...t, id: Date.now(), created_at: new Date().toISOString() });
    this.saveLocal();
  },

  getInvestments(userId) { return userId ? this.cache.investments.filter(i => i.userId == userId) : this.cache.investments; },

  async addInvestment(inv) {
    const dbInv = {
      user_id: inv.userId,
      package_id: inv.packageId,
      name: inv.name,
      investment: inv.investment,
      return_total: inv.returnTotal,
      days: inv.days,
      claimed_days: inv.claimed_days || 0,
      last_claim: inv.last_claim || null,
      status: inv.status || 'active',
      purchased_at: new Date().toISOString()
    };
    const { data: inserted, error } = await this.supabase.from('investments').insert([dbInv]).select().single();
    if (error) {
      console.error('Erro ao adicionar investimento:', error);
      // NUNCA fazer fallback local — o dinheiro já foi deduzido.
      // Lançar erro para que o caller possa REVERTER a dedução do saldo.
      throw new Error('Falha ao registar investimento no servidor: ' + (error?.message || 'erro desconhecido'));
    }
    const mapped = { ...inserted, userId: inserted.user_id, packageId: inserted.package_id, createdAt: inserted.purchased_at };
    this.cache.investments.push(mapped);
    return mapped;
  },

  async updateInvestment(id, data) {
    const { data: updated, error } = await this.supabase.from('investments').update(data).eq('id', id).select().single();
    if (!error && updated) {
      const idx = this.cache.investments.findIndex(i => i.id == id);
      if (idx >= 0) {
        this.cache.investments[idx] = { ...updated, userId: updated.user_id, packageId: updated.package_id, createdAt: updated.purchased_at };
      }
      return updated;
    } else {
      console.error('Update investment fail:', error);
      throw new Error('Falha ao atualizar investimento no servidor: ' + (error?.message || 'erro desconhecido'));
    }
  },

  async deleteUser(id) {
    const { error } = await this.supabase.from('users').delete().eq('id', id);
    if (!error) {
      const idx = this.cache.users.findIndex(u => u.id == id);
      if (idx >= 0) this.cache.users.splice(idx, 1);
    }
  },

  getCurrentUser() { const id = localStorage.getItem('cv_current_user'); return id ? this.getUser(parseInt(id)) : null; },
  setCurrentUser(u) { if (u) localStorage.setItem('cv_current_user', u.id); else localStorage.removeItem('cv_current_user'); }
};

// ─── 9 PRODUTOS (MÁQUINAS DE MINERAÇÃO ASIC) — ROI 3.1x em 40 dias ───────
const CRYPTO_PRODUCTS = [
  { id: 1, vipLevel: 1, name: 'KS5',     fullName: 'KS5 (KAS)',        logo: 'https://cdn-resource.btminer.com/wp-content/uploads/2025/02/KA3-1.png',       color: '#f7931a', price:  300,   days: 40, totalReturn:   930,    dailyReturn:   23.25,  scarcity: 87, badge: 'Quase Esgotado' },
  { id: 2, vipLevel: 2, name: 'AL',     fullName: 'AL (ALPH)',         logo: 'https://cdn-resource.btminer.com/wp-content/uploads/2023/10/sc-box-ii.webp',  color: '#00b4d8', price:  500,   days: 40, totalReturn:  1550,    dailyReturn:   38.75,  scarcity: 72, badge: null },
  { id: 3, vipLevel: 3, name: 'KS5L',   fullName: 'KS5L (KAS)',       logo: 'https://cdn-resource.btminer.com/wp-content/uploads/2023/10/KS3-768x576.webp', color: '#f7931a', price: 1000,   days: 40, totalReturn:  3100,    dailyReturn:   77.50,  scarcity: 65, badge: null },
  { id: 4, vipLevel: 4, name: 'M63S',   fullName: 'M63S (BTC)',       logo: 'https://cdn-resource.btminer.com/wp-content/uploads/2025/02/M63S.png',        color: '#00b4d8', price: 2000,   days: 40, totalReturn:  6200,    dailyReturn:  155.00,  scarcity: 54, badge: null },
  { id: 5, vipLevel: 5, name: 'K7',     fullName: 'K7 (CKB)',         logo: 'https://cdn-resource.btminer.com/wp-content/uploads/2023/05/K7.jpg',          color: '#e63946', price: 3000,   days: 40, totalReturn:  9300,    dailyReturn:  232.50,  scarcity: 48, badge: 'Popular' },
  { id: 6, vipLevel: 6, name: 'S21 Pro',fullName: 'S21 Pro (BTC)',    logo: 'https://cdn-resource.btminer.com/wp-content/uploads/2023/05/D9.jpg',          color: '#f7931a', price: 5000,   days: 40, totalReturn: 15500,    dailyReturn:  387.50,  scarcity: 41, badge: null },
  { id: 7, vipLevel: 7, name: 'BM-S3',  fullName: 'BM-S3 (SC/SCP)',  logo: 'https://cdn-resource.btminer.com/wp-content/uploads/2025/02/BM-KSMax1jpg.png', color: '#00b4d8', price: 8000,   days: 40, totalReturn: 24800,    dailyReturn:  620.00,  scarcity: 33, badge: null },
  { id: 8, vipLevel: 8, name: 'S21 Hyd',fullName: 'S21 Hyd (BTC)',   logo: 's21_hyd.png',                                                                    color: '#f7931a', price: 15000,  days: 40, totalReturn: 46500,    dailyReturn: 1162.50,  scarcity: 22, badge: 'Premium' },
  { id: 9, vipLevel: 9, name: 'S21 XP', fullName: 'S21 XP Hyd (BTC)',logo: 's21_xp.png',                                                                     color: '#fbbf24', price: 50000,  days: 40, totalReturn: 155000,   dailyReturn: 3875.00,  scarcity: 11, badge: 'Exclusivo' }
];

// ─── 4 AÇÕES (Crypto Mining Stocks) — ROI 3.1x em 15 dias ───────────────
const STOCK_PRODUCTS = [
  { id: 101, vipLevel: 2, name: 'MARA', fullName: 'Marathon Digital (MARA)', logo: 'stock_mara.png',  color: '#f7931a', price:  1500, days: 15, totalReturn:  4650, dailyReturn:  310.00, scarcity: 80, badge: null },
  { id: 102, vipLevel: 3, name: 'RIOT', fullName: 'Riot Platforms (RIOT)',   logo: 'stock_riot.png',  color: '#ef4444', price:  3000, days: 15, totalReturn:  9300, dailyReturn:  620.00, scarcity: 65, badge: null },
  { id: 103, vipLevel: 5, name: 'CLSK', fullName: 'CleanSpark (CLSK)',       logo: 'stock_clsk.png',  color: '#22c55e', price:  6000, days: 15, totalReturn: 18600, dailyReturn: 1240.00, scarcity: 40, badge: null },
  { id: 104, vipLevel: 7, name: 'CORZ', fullName: 'Core Scientific (CORZ)', logo: 'stock_corz.png',  color: '#a855f7', price: 10000, days: 15, totalReturn: 31000, dailyReturn: 2066.67, scarcity: 20, badge: null }
];

// ─── DADOS DE PROVA SOCIAL ──────────────────
const SOCIAL_PROOF = [
  { type:'invest', name:'Carlos M.', amount:1000, product:'SOL' },
  { type:'withdraw', name:'Ana B.', amount:2500 },
  { type:'invest', name:'João P.', amount:5000, product:'BNB' },
  { type:'withdraw', name:'Maria F.', amount:15000 },
  { type:'invest', name:'David L.', amount:300, product:'stETH' },
  { type:'invest', name:'Fatima S.', amount:3000, product:'BNB' },
  { type:'withdraw', name:'Ricardo T.', amount:5000 },
  { type:'invest', name:'Isabel C.', amount:15000, product:'ETH' },
  { type:'withdraw', name:'Pedro N.', amount:750 },
  { type:'invest', name:'Luisa V.', amount:50000, product:'BTC' },
  { type:'invest', name:'Manuel A.', amount:2000, product:'USDC' },
  { type:'withdraw', name:'Sofia R.', amount:10000 },
  { type:'invest', name:'Tiago K.', amount:8000, product:'USDT' },
  { type:'withdraw', name:'Beatriz G.', amount:40000 },
  { type:'invest', name:'Nuno F.', amount:500, product:'TRX' },
];

const LIVE_COUNT = () => Math.floor(Math.random() * 80) + 180;
