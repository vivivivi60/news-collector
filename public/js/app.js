const app = {
  currentPage: 'home',
  categories: [],
  articles: [],
  rssSources: [],
  clipboardUrl: null,

  async init() {
    await dbApi.initDefaults();
    this.categories = await dbApi.categories.getAll();
    this.setupNav();
    this.setupShareTarget();
    this.checkClipboard();
    this.registerSW();
    this.navigate(location.hash.slice(1) || 'home');
  },

  registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  },

  setupNav() {
    document.getElementById('bottomNav').addEventListener('click', (e) => {
      const item = e.target.closest('.nav-item');
      if (!item) return;
      this.navigate(item.dataset.page);
    });
  },

  navigate(page) {
    this.currentPage = page;
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.page === page);
    });
    location.hash = page;

    switch (page) {
      case 'home': this.renderHome(); break;
      case 'add': this.renderAdd(); break;
      case 'categories': this.renderCategories(); break;
      case 'rss': this.renderRss(); break;
      default: this.renderHome();
    }
    window.scrollTo(0, 0);
  },

  // ===== 首页 =====
  async renderHome() {
    this.articles = await dbApi.articles.getAll();
    this.categories = await dbApi.categories.getAll();
    const appEl = document.getElementById('app');
    appEl.innerHTML = '';

    const header = document.createElement('header');
    header.className = 'page-header';

    const h1 = document.createElement('h1');
    h1.textContent = '我的资讯库';
    header.appendChild(h1);

    const filterBar = document.createElement('div');
    filterBar.className = 'filter-bar';

    const select = document.createElement('select');
    select.id = 'catFilter';
    select.addEventListener('change', () => this.filterHome());

    const optAll = document.createElement('option');
    optAll.value = '';
    optAll.textContent = '全部';
    select.appendChild(optAll);

    for (const c of this.categories) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      select.appendChild(opt);
    }
    filterBar.appendChild(select);
    header.appendChild(filterBar);
    appEl.appendChild(header);

    const list = document.createElement('div');
    list.className = 'article-list';
    list.id = 'articleList';
    this.buildArticleList(list, this.articles);
    appEl.appendChild(list);
  },

  buildArticleList(container, articles) {
    container.innerHTML = '';
    if (articles.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📭</div>
          <p>还没有资讯</p>
          <button class="btn btn-primary" id="btnAddFirst">添加第一篇</button>
        </div>`;
      const btn = container.querySelector('#btnAddFirst');
      if (btn) btn.addEventListener('click', () => this.navigate('add'));
      return;
    }

    for (const a of articles) {
      const cat = this.categories.find(c => c.id === a.categoryId);
      const card = document.createElement('div');
      card.className = 'article-card' + (a.read ? ' read' : '');
      card.dataset.id = a.id;

      const content = document.createElement('div');
      content.className = 'article-content';
      content.addEventListener('click', () => this.openArticle(a.id));

      if (a.imageUrl) {
        const img = document.createElement('div');
        img.className = 'article-image';
        img.style.backgroundImage = `url('${a.imageUrl}')`;
        content.appendChild(img);
      }

      const body = document.createElement('div');
      body.className = 'article-body';

      const h3 = document.createElement('h3');
      h3.textContent = a.title;
      body.appendChild(h3);

      if (a.summary) {
        const p = document.createElement('p');
        p.className = 'article-summary';
        p.textContent = a.summary.slice(0, 80) + '...';
        body.appendChild(p);
      }

      const meta = document.createElement('div');
      meta.className = 'article-meta';

      const badge = document.createElement('span');
      badge.className = 'cat-badge';
      badge.style.background = cat?.color || '#999';
      badge.textContent = cat?.name || '未分类';
      meta.appendChild(badge);

      const sourceSpan = document.createElement('span');
      sourceSpan.textContent = a.source || '手动收藏';
      meta.appendChild(sourceSpan);

      const dateSpan = document.createElement('span');
      dateSpan.textContent = this.formatDate(a.createdAt);
      meta.appendChild(dateSpan);

      body.appendChild(meta);
      content.appendChild(body);
      card.appendChild(content);

      const actions = document.createElement('div');
      actions.className = 'article-actions';

      const readBtn = document.createElement('button');
      readBtn.textContent = a.read ? '👁️' : '👁️‍🗨️';
      readBtn.title = '标记已读';
      readBtn.addEventListener('click', (e) => { e.stopPropagation(); this.toggleRead(a.id); });
      actions.appendChild(readBtn);

      const delBtn = document.createElement('button');
      delBtn.textContent = '🗑️';
      delBtn.title = '删除';
      delBtn.addEventListener('click', (e) => { e.stopPropagation(); this.deleteArticle(a.id); });
      actions.appendChild(delBtn);

      card.appendChild(actions);
      container.appendChild(card);
    }
  },

  async filterHome() {
    const catId = document.getElementById('catFilter').value;
    const articles = catId
      ? await dbApi.articles.getByCategory(catId)
      : await dbApi.articles.getAll();
    const list = document.getElementById('articleList');
    this.buildArticleList(list, articles);
  },

  async openArticle(id) {
    const a = await dbApi.articles.get(id);
    if (!a) return;
    await dbApi.articles.update(id, { read: true });
    window.open(a.url, '_blank');
  },

  async toggleRead(id) {
    const a = await dbApi.articles.get(id);
    await dbApi.articles.update(id, { read: !a.read });
    this.renderHome();
  },

  async deleteArticle(id) {
    if (!confirm('确定删除这条资讯？')) return;
    await dbApi.articles.delete(id);
    this.renderHome();
  },

  // ===== 添加资讯 =====
  renderAdd(url = '') {
    const appEl = document.getElementById('app');
    appEl.innerHTML = '';

    const header = document.createElement('header');
    header.className = 'page-header';

    const backBtn = document.createElement('button');
    backBtn.className = 'back-btn';
    backBtn.textContent = '← 返回';
    backBtn.addEventListener('click', () => this.navigate('home'));
    header.appendChild(backBtn);

    const h1 = document.createElement('h1');
    h1.textContent = '添加资讯';
    header.appendChild(h1);
    appEl.appendChild(header);

    const form = document.createElement('div');
    form.className = 'add-form';

    // 链接解析区
    const linkGroup = document.createElement('div');
    linkGroup.className = 'input-group';

    const linkLabel = document.createElement('label');
    linkLabel.textContent = '文章链接';
    linkGroup.appendChild(linkLabel);

    const linkInput = document.createElement('input');
    linkInput.type = 'url';
    linkInput.id = 'articleUrl';
    linkInput.placeholder = 'https://...';
    linkInput.value = url;
    linkGroup.appendChild(linkInput);

    const parseBtn = document.createElement('button');
    parseBtn.className = 'btn btn-primary';
    parseBtn.textContent = '解析链接';
    parseBtn.addEventListener('click', () => this.parseArticle());
    linkGroup.appendChild(parseBtn);

    form.appendChild(linkGroup);

    const resultDiv = document.createElement('div');
    resultDiv.id = 'parseResult';
    form.appendChild(resultDiv);

    const hr = document.createElement('hr');
    form.appendChild(hr);

    // RSS 添加区
    const rssGroup = document.createElement('div');
    rssGroup.className = 'input-group';

    const rssLabel = document.createElement('label');
    rssLabel.textContent = '或添加 RSS 源';
    rssGroup.appendChild(rssLabel);

    const rssInput = document.createElement('input');
    rssInput.type = 'url';
    rssInput.id = 'rssUrl';
    rssInput.placeholder = 'https://.../feed.xml';
    rssGroup.appendChild(rssInput);

    const rssCat = document.createElement('select');
    rssCat.id = 'rssCat';
    for (const c of this.categories) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      rssCat.appendChild(opt);
    }
    rssGroup.appendChild(rssCat);

    const rssBtn = document.createElement('button');
    rssBtn.className = 'btn btn-primary';
    rssBtn.textContent = '添加 RSS';
    rssBtn.addEventListener('click', () => this.addRssSource());
    rssGroup.appendChild(rssBtn);

    form.appendChild(rssGroup);
    appEl.appendChild(form);

    if (url) this.parseArticle();
  },

  async parseArticle() {
    const input = document.getElementById('articleUrl');
    const url = input.value.trim();
    if (!url) return alert('请输入链接');

    const btn = input.nextElementSibling;
    const originalText = btn.textContent;
    btn.textContent = '解析中...';
    btn.disabled = true;

    try {
      const data = await api.parseLink(url);
      this.showParseResult(url, data);
    } catch (err) {
      alert('解析失败：' + err.message);
    } finally {
      btn.textContent = originalText;
      btn.disabled = false;
    }
  },

  showParseResult(url, data) {
    const container = document.getElementById('parseResult');
    container.innerHTML = '';

    const preview = document.createElement('div');
    preview.className = 'parse-preview';

    if (data.image) {
      const imgWrap = document.createElement('div');
      imgWrap.className = 'preview-image';
      const img = document.createElement('img');
      img.src = data.image;
      img.addEventListener('error', () => img.style.display = 'none');
      imgWrap.appendChild(img);
      preview.appendChild(imgWrap);
    }

    const body = document.createElement('div');
    body.className = 'preview-body';

    const h3 = document.createElement('h3');
    h3.textContent = data.title;
    body.appendChild(h3);

    if (data.description) {
      const p = document.createElement('p');
      p.textContent = data.description;
      body.appendChild(p);
    }

    const site = document.createElement('span');
    site.className = 'site-name';
    site.textContent = data.siteName;
    body.appendChild(site);
    preview.appendChild(body);
    container.appendChild(preview);

    const catGroup = document.createElement('div');
    catGroup.className = 'input-group';

    const catLabel = document.createElement('label');
    catLabel.textContent = '归属兴趣';
    catGroup.appendChild(catLabel);

    const catSelect = document.createElement('select');
    catSelect.id = 'articleCat';
    for (const c of this.categories) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      catSelect.appendChild(opt);
    }
    catGroup.appendChild(catSelect);
    container.appendChild(catGroup);

    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn btn-primary btn-block';
    saveBtn.textContent = '保存到资讯库';
    saveBtn.addEventListener('click', () => this.saveArticle(url, data));
    container.appendChild(saveBtn);
  },

  async saveArticle(url, data) {
    const catId = document.getElementById('articleCat').value;
    await dbApi.articles.add({
      title: data.title,
      url,
      summary: data.description,
      imageUrl: data.image,
      categoryId: catId,
      source: data.siteName || '手动收藏'
    });
    alert('保存成功！');
    this.navigate('home');
  },

  async addRssSource() {
    const url = document.getElementById('rssUrl').value.trim();
    const catId = document.getElementById('rssCat').value;
    if (!url) return alert('请输入 RSS 地址');

    try {
      const data = await api.fetchRss(url);
      const name = data.articles[0]?.title?.split('-')[1]?.trim() || new URL(url).hostname;
      await dbApi.rssSources.add({ url, name, categoryId: catId });
      alert('RSS 源添加成功！');
      document.getElementById('rssUrl').value = '';
    } catch (err) {
      alert('RSS 验证失败：' + err.message);
    }
  },

  // ===== 兴趣管理 =====
  async renderCategories() {
    this.categories = await dbApi.categories.getAll();
    const appEl = document.getElementById('app');
    appEl.innerHTML = '';

    const header = document.createElement('header');
    header.className = 'page-header';

    const backBtn = document.createElement('button');
    backBtn.className = 'back-btn';
    backBtn.textContent = '← 返回';
    backBtn.addEventListener('click', () => this.navigate('home'));
    header.appendChild(backBtn);

    const h1 = document.createElement('h1');
    h1.textContent = '兴趣分类';
    header.appendChild(h1);
    appEl.appendChild(header);

    const list = document.createElement('div');
    list.className = 'category-list';

    for (const c of this.categories) {
      const card = document.createElement('div');
      card.className = 'category-card';
      card.style.borderLeftColor = c.color;

      const info = document.createElement('div');
      info.className = 'cat-info';

      const dot = document.createElement('span');
      dot.className = 'cat-dot';
      dot.style.background = c.color;
      info.appendChild(dot);

      const name = document.createElement('span');
      name.className = 'cat-name';
      name.textContent = c.name;
      info.appendChild(name);
      card.appendChild(info);

      const delBtn = document.createElement('button');
      delBtn.className = 'btn-icon';
      delBtn.textContent = '🗑️';
      delBtn.addEventListener('click', () => this.deleteCategory(c.id));
      card.appendChild(delBtn);

      list.appendChild(card);
    }
    appEl.appendChild(list);

    const addWrap = document.createElement('div');
    addWrap.className = 'add-category';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = 'newCatName';
    nameInput.placeholder = '新分类名称';
    addWrap.appendChild(nameInput);

    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.id = 'newCatColor';
    colorInput.value = '#3B82F6';
    addWrap.appendChild(colorInput);

    const addBtn = document.createElement('button');
    addBtn.className = 'btn btn-primary';
    addBtn.textContent = '添加';
    addBtn.addEventListener('click', () => this.addCategory());
    addWrap.appendChild(addBtn);

    appEl.appendChild(addWrap);
  },

  async addCategory() {
    const name = document.getElementById('newCatName').value.trim();
    const color = document.getElementById('newCatColor').value;
    if (!name) return alert('请输入分类名称');
    await dbApi.categories.add({ name, color });
    this.renderCategories();
  },

  async deleteCategory(id) {
    if (!confirm('确定删除这个分类？所属文章将变为未分类。')) return;
    await dbApi.categories.delete(id);
    this.renderCategories();
  },

  // ===== RSS 管理 =====
  async renderRss() {
    this.rssSources = await dbApi.rssSources.getAll();
    this.categories = await dbApi.categories.getAll();
    const appEl = document.getElementById('app');
    appEl.innerHTML = '';

    const header = document.createElement('header');
    header.className = 'page-header';

    const backBtn = document.createElement('button');
    backBtn.className = 'back-btn';
    backBtn.textContent = '← 返回';
    backBtn.addEventListener('click', () => this.navigate('home'));
    header.appendChild(backBtn);

    const h1 = document.createElement('h1');
    h1.textContent = 'RSS 订阅';
    header.appendChild(h1);
    appEl.appendChild(header);

    const list = document.createElement('div');
    list.className = 'rss-list';

    for (const s of this.rssSources) {
      const cat = this.categories.find(c => c.id === s.categoryId);
      const card = document.createElement('div');
      card.className = 'rss-card';

      const info = document.createElement('div');
      info.className = 'rss-info';

      const h4 = document.createElement('h4');
      h4.textContent = s.name;
      info.appendChild(h4);

      const urlP = document.createElement('p');
      urlP.className = 'rss-url';
      urlP.textContent = s.url;
      info.appendChild(urlP);

      const meta = document.createElement('div');
      meta.className = 'rss-meta';

      const badge = document.createElement('span');
      badge.className = 'cat-badge';
      badge.style.background = cat?.color || '#999';
      badge.textContent = cat?.name || '未分类';
      meta.appendChild(badge);

      const updateSpan = document.createElement('span');
      updateSpan.textContent = s.lastFetchedAt ? '更新于 ' + this.formatDate(s.lastFetchedAt) : '未抓取';
      meta.appendChild(updateSpan);
      info.appendChild(meta);
      card.appendChild(info);

      const actions = document.createElement('div');
      actions.className = 'rss-actions';

      const fetchBtn = document.createElement('button');
      fetchBtn.className = 'btn btn-small';
      fetchBtn.textContent = '抓取';
      fetchBtn.addEventListener('click', () => this.fetchRssNow(s.id, fetchBtn));
      actions.appendChild(fetchBtn);

      const delBtn = document.createElement('button');
      delBtn.className = 'btn-icon';
      delBtn.textContent = '🗑️';
      delBtn.addEventListener('click', () => this.deleteRss(s.id));
      actions.appendChild(delBtn);

      card.appendChild(actions);
      list.appendChild(card);
    }
    appEl.appendChild(list);
  },

  async fetchRssNow(id, btn) {
    const src = await dbApi.rssSources.get(id);
    if (!src) return;

    const originalText = btn.textContent;
    btn.textContent = '抓取中...';
    btn.disabled = true;

    try {
      const data = await api.fetchRss(src.url);
      let added = 0;
      const all = await dbApi.articles.getAll();
      const existingUrls = new Set(all.map(a => a.url));

      for (const item of data.articles) {
        if (!existingUrls.has(item.link) && item.link) {
          await dbApi.articles.add({
            title: item.title,
            url: item.link,
            summary: item.description,
            imageUrl: item.image,
            categoryId: src.categoryId,
            source: `RSS:${src.name}`
          });
          added++;
        }
      }
      await dbApi.rssSources.update(id, { lastFetchedAt: new Date().toISOString() });
      alert(`抓取完成，新增 ${added} 篇文章`);
      this.renderRss();
    } catch (err) {
      alert('抓取失败：' + err.message);
      btn.textContent = originalText;
      btn.disabled = false;
    }
  },

  async deleteRss(id) {
    if (!confirm('确定删除这个 RSS 源？')) return;
    await dbApi.rssSources.delete(id);
    this.renderRss();
  },

  // ===== 剪贴板 =====
  async checkClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      const urlMatch = text.match(/https?:\/\/[^\s]+/);
      if (urlMatch && this.currentPage !== 'add') {
        this.clipboardUrl = urlMatch[0];
        document.getElementById('clipboardUrl').textContent = this.clipboardUrl;
        document.getElementById('clipboardModal').classList.add('show');
      }
    } catch {
      // 剪贴板权限被拒绝，静默忽略
    }
  },

  dismissClipboard() {
    document.getElementById('clipboardModal').classList.remove('show');
    this.clipboardUrl = null;
  },

  useClipboard() {
    document.getElementById('clipboardModal').classList.remove('show');
    this.navigate('add');
    setTimeout(() => {
      const input = document.getElementById('articleUrl');
      if (input) {
        input.value = this.clipboardUrl;
        this.parseArticle();
      }
    }, 100);
  },

  // ===== 分享目标 =====
  setupShareTarget() {
    const urlParams = new URLSearchParams(location.search);
    const sharedUrl = urlParams.get('url') || urlParams.get('text');
    if (sharedUrl && sharedUrl.startsWith('http')) {
      history.replaceState(null, '', location.pathname);
      this.navigate('add');
      setTimeout(() => {
        const input = document.getElementById('articleUrl');
        if (input) {
          input.value = sharedUrl;
          this.parseArticle();
        }
      }, 100);
    }
  },

  // ===== 工具 =====
  formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const now = new Date();
    const diff = (now - d) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }
};

document.addEventListener('DOMContentLoaded', () => app.init());
