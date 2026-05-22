const db = new Dexie('NewsCollectorDB');

db.version(1).stores({
  categories: 'id, name, createdAt',
  rssSources: 'id, url, name, categoryId, lastFetchedAt, active',
  articles: 'id, title, url, categoryId, read, favorite, createdAt'
});

const dbApi = {
  async initDefaults() {
    const count = await db.categories.count();
    if (count === 0) {
      await db.categories.bulkAdd([
        { id: 'ai', name: '人工智能', color: '#3B82F6', createdAt: new Date().toISOString() },
        { id: 'business', name: '企业管理', color: '#10B981', createdAt: new Date().toISOString() },
        { id: 'food', name: '美食', color: '#F59E0B', createdAt: new Date().toISOString() }
      ]);
    }
  },

  categories: {
    getAll: () => db.categories.toArray(),
    add: (cat) => db.categories.add({ ...cat, id: crypto.randomUUID(), createdAt: new Date().toISOString() }),
    delete: (id) => db.categories.delete(id),
    get: (id) => db.categories.get(id)
  },

  rssSources: {
    getAll: () => db.rssSources.toArray(),
    add: (src) => db.rssSources.add({ ...src, id: crypto.randomUUID(), lastFetchedAt: null, active: true }),
    delete: (id) => db.rssSources.delete(id),
    update: (id, changes) => db.rssSources.update(id, changes),
    get: (id) => db.rssSources.get(id)
  },

  articles: {
    getAll: () => db.articles.orderBy('createdAt').reverse().toArray(),
    getByCategory: (catId) => db.articles.where('categoryId').equals(catId).reverse().sortBy('createdAt'),
    add: (art) => db.articles.add({ ...art, id: crypto.randomUUID(), read: false, favorite: false, createdAt: new Date().toISOString() }),
    delete: (id) => db.articles.delete(id),
    update: (id, changes) => db.articles.update(id, changes),
    get: (id) => db.articles.get(id),
    count: () => db.articles.count()
  }
};

window.dbApi = dbApi;
