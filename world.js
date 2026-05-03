// ========== 世界书模块（原地切换编辑模式，无闪烁 + 小人图标 Font Awesome + 弹窗保留） ==========
(function() {
  const worldMainPage = document.getElementById('world-page');
  const globalWorldPage = document.getElementById('global-world-page');
  const localWorldPage = document.getElementById('local-world-page');
  const globalListEl = document.getElementById('global-world-list');
  const localListEl = document.getElementById('local-world-list');
  const globalAddBtn = document.getElementById('global-add-btn');
  const localAddBtn = document.getElementById('local-add-btn');
  const worldBackBtn = document.getElementById('world-back-btn');
  const globalBackBtn = document.getElementById('global-back-btn');
  const localBackBtn = document.getElementById('local-back-btn');

  const STORAGE_GLOBAL = 'global_world_book';
  const STORAGE_LOCAL = 'local_world_book';

  let globalEntries = [];
  let localEntries = [];

  let mammothLoaded = false;
  function loadMammoth() {
    return new Promise((resolve, reject) => {
      if (window.mammoth) { resolve(); return; }
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/mammoth@1.4.2/mammoth.browser.min.js';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('加载 mammoth.js 失败'));
      document.head.appendChild(script);
    });
  }

  async function readFileContent(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'txt') {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = e => resolve(e.target.result);
        reader.onerror = e => reject(e);
        reader.readAsText(file, 'UTF-8');
      });
    } else if (ext === 'docx') {
      await loadMammoth();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async (e) => {
          try {
            const arrayBuffer = e.target.result;
            const result = await window.mammoth.extractRawText({ arrayBuffer });
            resolve(result.value);
          } catch (err) { reject(err); }
        };
        reader.onerror = e => reject(e);
        reader.readAsArrayBuffer(file);
      });
    } else {
      throw new Error('仅支持 .txt 或 .docx 文件');
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, m => m === '&' ? '&amp;' : m === '<' ? '&lt;' : '&gt;');
  }

  function loadGlobal() {
    const stored = localStorage.getItem(STORAGE_GLOBAL);
    globalEntries = stored ? JSON.parse(stored) : [];
    renderGlobalList();
  }
  function saveGlobal() { localStorage.setItem(STORAGE_GLOBAL, JSON.stringify(globalEntries)); }
  function loadLocal() {
    const stored = localStorage.getItem(STORAGE_LOCAL);
    localEntries = stored ? JSON.parse(stored) : [];
    renderLocalList();
  }
  function saveLocal() { localStorage.setItem(STORAGE_LOCAL, JSON.stringify(localEntries)); }

  function renderGlobalList() {
    if (!globalListEl) return;
    globalListEl.innerHTML = '';
    if (!globalEntries.length) {
      globalListEl.innerHTML = '<div class="empty-world">暂无条目，点击右上角 + 添加</div>';
      return;
    }
    globalEntries.forEach(entry => {
      const item = document.createElement('div');
      item.className = 'world-item';
      item.innerHTML = `
        <div class="world-item-title">${escapeHtml(entry.title)}</div>
        <div class="world-item-category">📁 ${escapeHtml(entry.category || '未分组')}</div>
        <div class="world-item-preview">${escapeHtml(entry.content.slice(0, 80))}${entry.content.length > 80 ? '…' : ''}</div>
      `;
      item.addEventListener('click', () => showDetail(entry, 'global'));
      globalListEl.appendChild(item);
    });
  }

  function renderLocalList() {
    if (!localListEl) return;
    localListEl.innerHTML = '';
    if (!localEntries.length) {
      localListEl.innerHTML = '<div class="empty-world">暂无条目，点击右上角 + 添加</div>';
      return;
    }
    const conversations = JSON.parse(localStorage.getItem('wechat_conversations') || '[]');
    localEntries.forEach(entry => {
      const role = conversations.find(c => c.id === entry.roleId);
      const roleName = role ? (role.note || role.name) : '未知角色';
      const item = document.createElement('div');
      item.className = 'world-item';
      item.innerHTML = `
        <div class="world-item-title">${escapeHtml(entry.title)}</div>
        <div class="world-item-category">📁 ${escapeHtml(entry.category || '未分组')} ｜ <i class="fa fa-user-circle-o"></i> ${escapeHtml(roleName)}</div>
        <div class="world-item-preview">${escapeHtml(entry.content.slice(0, 80))}${entry.content.length > 80 ? '…' : ''}</div>
      `;
      item.addEventListener('click', () => showDetail(entry, 'local'));
      localListEl.appendChild(item);
    });
  }

  let currentDetailOverlay = null;
  let currentDetailEntry = null;
  let currentDetailType = null;

  function showDetail(entry, type) {
    currentDetailEntry = entry;
    currentDetailType = type;
    const isGlobal = type === 'global';
    const container = document.createElement('div');
    container.className = 'world-detail-content';
    container.innerHTML = `
      <div class="world-detail-title">${escapeHtml(entry.title)}</div>
      <div style="font-size:13px; color:#666; margin-bottom:8px;">📁 ${escapeHtml(entry.category || '未分组')}</div>
      <div class="world-detail-text">${escapeHtml(entry.content).replace(/\n/g, '<br>')}</div>
      <div style="display:flex; gap:12px; justify-content:center; margin-top:20px;">
        <button id="editWorldBtn" class="modal-btn confirm" style="flex:1;">编辑</button>
        <button id="deleteWorldBtn" class="modal-btn cancel" style="flex:1;">删除</button>
      </div>
    `;

    Modal.show({
      title: '世界书条目',
      content: container,
      showConfirm: false,
      showCancel: false,
      onCancel: () => {
        currentDetailOverlay = null;
        currentDetailEntry = null;
        currentDetailType = null;
      }
    });
    currentDetailOverlay = Modal.currentOverlay;

    setTimeout(() => {
      const editBtn = document.getElementById('editWorldBtn');
      const deleteBtn = document.getElementById('deleteWorldBtn');
      if (editBtn) {
        editBtn.addEventListener('click', () => {
          switchToEditMode();
        });
      }
      if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
          if (confirm('确定删除这个条目吗？')) {
            if (isGlobal) {
              globalEntries = globalEntries.filter(e => e.id !== entry.id);
              saveGlobal();
              renderGlobalList();
            } else {
              localEntries = localEntries.filter(e => e.id !== entry.id);
              saveLocal();
              renderLocalList();
            }
            Modal.hide();
            alert('已删除');
          }
        });
      }
    }, 50);
  }

  function switchToEditMode() {
    if (!currentDetailOverlay) return;
    const entry = currentDetailEntry;
    const type = currentDetailType;
    const isGlobal = type === 'global';
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.gap = '12px';

    const importBtn = document.createElement('button');
    importBtn.textContent = '📄 导入文件 (txt/docx)';
    importBtn.style.cssText = 'background:none; border:1px solid #ddd; border-radius:20px; padding:4px 12px; font-size:12px; color:#666; cursor:pointer; align-self:flex-start; margin-bottom:4px;';
    importBtn.type = 'button';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.txt,.docx';
    fileInput.style.display = 'none';
    importBtn.addEventListener('click', () => fileInput.click());
    const contentTextarea = document.createElement('textarea');
    contentTextarea.placeholder = '内容（支持多行）';
    contentTextarea.className = 'modal-textarea';
    contentTextarea.rows = 6;
    contentTextarea.value = entry.content;
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const content = await readFileContent(file);
        contentTextarea.value = content.trim();
        alert('文件内容已导入到“内容”框');
      } catch (err) {
        alert('导入失败：' + err.message);
      }
      fileInput.value = '';
    });
    container.appendChild(importBtn);
    container.appendChild(fileInput);

    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.placeholder = '标题';
    titleInput.className = 'modal-input';
    titleInput.value = entry.title;
    container.appendChild(titleInput);

    const categoryInput = document.createElement('input');
    categoryInput.type = 'text';
    categoryInput.placeholder = '分组（选填）';
    categoryInput.className = 'modal-input';
    categoryInput.value = entry.category || '';
    container.appendChild(categoryInput);

    let roleSelect = null;
    if (!isGlobal) {
      const convs = JSON.parse(localStorage.getItem('wechat_conversations') || '[]');
      roleSelect = document.createElement('select');
      roleSelect.className = 'role-select';
      roleSelect.innerHTML = '<option value="">请选择绑定的角色</option>';
      convs.forEach(conv => {
        const displayName = conv.note || conv.name || '未命名';
        roleSelect.innerHTML += `<option value="${conv.id}" ${entry.roleId === conv.id ? 'selected' : ''}>${escapeHtml(displayName)}</option>`;
      });
      container.appendChild(roleSelect);
    }

    container.appendChild(contentTextarea);

    const btnDiv = document.createElement('div');
    btnDiv.style.display = 'flex';
    btnDiv.style.gap = '12px';
    btnDiv.style.marginTop = '8px';
    const saveBtn = document.createElement('button');
    saveBtn.textContent = '保存';
    saveBtn.className = 'modal-btn confirm';
    saveBtn.style.flex = '1';
    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = '取消';
    cancelBtn.className = 'modal-btn cancel';
    cancelBtn.style.flex = '1';
    btnDiv.appendChild(saveBtn);
    btnDiv.appendChild(cancelBtn);
    container.appendChild(btnDiv);

    const modalContainer = currentDetailOverlay.querySelector('.modal-container');
    const oldContent = modalContainer.querySelector('.modal-content');
    if (oldContent) oldContent.remove();
    const newContentDiv = document.createElement('div');
    newContentDiv.className = 'modal-content';
    newContentDiv.appendChild(container);
    modalContainer.appendChild(newContentDiv);
    const titleEl = modalContainer.querySelector('.modal-title');
    if (titleEl) titleEl.textContent = '编辑世界书';

    saveBtn.addEventListener('click', () => {
      const newTitle = titleInput.value.trim();
      const newCategory = categoryInput.value.trim();
      const newContent = contentTextarea.value.trim();
      if (!newTitle) {
        alert('标题不能为空');
        return;
      }
      if (!newContent) {
        alert('内容不能为空');
        return;
      }
      if (!isGlobal && (!roleSelect || !roleSelect.value)) {
        alert('请选择绑定的角色');
        return;
      }
      entry.title = newTitle;
      entry.category = newCategory;
      entry.content = newContent;
      if (!isGlobal) entry.roleId = roleSelect.value;
      if (isGlobal) { saveGlobal(); renderGlobalList(); }
      else { saveLocal(); renderLocalList(); }
      Modal.hide();
      alert('保存成功');
    });
    cancelBtn.addEventListener('click', () => {
      restoreDetailView();
    });
  }

  function restoreDetailView() {
    if (!currentDetailOverlay || !currentDetailEntry) return;
    const entry = currentDetailEntry;
    const type = currentDetailType;
    const isGlobal = type === 'global';
    const container = document.createElement('div');
    container.className = 'world-detail-content';
    container.innerHTML = `
      <div class="world-detail-title">${escapeHtml(entry.title)}</div>
      <div style="font-size:13px; color:#666; margin-bottom:8px;">📁 ${escapeHtml(entry.category || '未分组')}</div>
      <div class="world-detail-text">${escapeHtml(entry.content).replace(/\n/g, '<br>')}</div>
      <div style="display:flex; gap:12px; justify-content:center; margin-top:20px;">
        <button id="editWorldBtnRestore" class="modal-btn confirm" style="flex:1;">编辑</button>
        <button id="deleteWorldBtnRestore" class="modal-btn cancel" style="flex:1;">删除</button>
      </div>
    `;
    const modalContainer = currentDetailOverlay.querySelector('.modal-container');
    const oldContent = modalContainer.querySelector('.modal-content');
    if (oldContent) oldContent.remove();
    const newContentDiv = document.createElement('div');
    newContentDiv.className = 'modal-content';
    newContentDiv.appendChild(container);
    modalContainer.appendChild(newContentDiv);
    const titleEl = modalContainer.querySelector('.modal-title');
    if (titleEl) titleEl.textContent = '世界书条目';

    setTimeout(() => {
      const editBtn = document.getElementById('editWorldBtnRestore');
      const deleteBtn = document.getElementById('deleteWorldBtnRestore');
      if (editBtn) {
        editBtn.addEventListener('click', () => switchToEditMode());
      }
      if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
          if (confirm('确定删除这个条目吗？')) {
            if (isGlobal) {
              globalEntries = globalEntries.filter(e => e.id !== entry.id);
              saveGlobal();
              renderGlobalList();
            } else {
              localEntries = localEntries.filter(e => e.id !== entry.id);
              saveLocal();
              renderLocalList();
            }
            Modal.hide();
            alert('已删除');
          }
        });
      }
    }, 50);
  }

  // 新增世界书（支持验证失败不关闭弹窗）
  function showAddModal(type) {
    const isGlobal = type === 'global';
    const title = '添加世界书';
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.gap = '12px';

    const importBtn = document.createElement('button');
    importBtn.textContent = '📄 导入文件 (txt/docx)';
    importBtn.style.cssText = 'background:none; border:1px solid #ddd; border-radius:20px; padding:4px 12px; font-size:12px; color:#666; cursor:pointer; align-self:flex-start; margin-bottom:4px;';
    importBtn.type = 'button';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.txt,.docx';
    fileInput.style.display = 'none';
    importBtn.addEventListener('click', () => fileInput.click());
    const contentTextarea = document.createElement('textarea');
    contentTextarea.placeholder = '内容（支持多行）';
    contentTextarea.className = 'modal-textarea';
    contentTextarea.rows = 6;
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const content = await readFileContent(file);
        contentTextarea.value = content.trim();
        alert('文件内容已导入');
      } catch (err) {
        alert('导入失败：' + err.message);
      }
      fileInput.value = '';
    });
    container.appendChild(importBtn);
    container.appendChild(fileInput);

    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.placeholder = '标题';
    titleInput.className = 'modal-input';
    container.appendChild(titleInput);

    const categoryInput = document.createElement('input');
    categoryInput.type = 'text';
    categoryInput.placeholder = '分组（选填）';
    categoryInput.className = 'modal-input';
    container.appendChild(categoryInput);

    let roleSelect = null;
    if (!isGlobal) {
      const convs = JSON.parse(localStorage.getItem('wechat_conversations') || '[]');
      roleSelect = document.createElement('select');
      roleSelect.className = 'role-select';
      roleSelect.innerHTML = '<option value="">请选择绑定的角色</option>';
      convs.forEach(conv => {
        const displayName = conv.note || conv.name || '未命名';
        roleSelect.innerHTML += `<option value="${conv.id}">${escapeHtml(displayName)}</option>`;
      });
      container.appendChild(roleSelect);
    }
    container.appendChild(contentTextarea);

    Modal.show({
      title: title,
      content: container,
      confirmText: '保存',
      cancelText: '取消',
      onConfirm: () => {
        const newTitle = titleInput.value.trim();
        const newCategory = categoryInput.value.trim();
        const newContent = contentTextarea.value.trim();
        if (!newTitle) {
          alert('标题不能为空');
          return false;  // 阻止弹窗关闭
        }
        if (!newContent) {
          alert('内容不能为空');
          return false;
        }
        if (!isGlobal && (!roleSelect || !roleSelect.value)) {
          alert('请选择绑定的角色');
          return false;
        }
        const newId = Date.now().toString();
        const newEntry = {
          id: newId,
          title: newTitle,
          category: newCategory,
          content: newContent
        };
        if (!isGlobal) newEntry.roleId = roleSelect.value;
        if (isGlobal) {
          globalEntries.push(newEntry);
          saveGlobal();
          renderGlobalList();
        } else {
          localEntries.push(newEntry);
          saveLocal();
          renderLocalList();
        }
        Modal.hide(); // 保存成功才关闭
        return true;
      }
    });
  }

  function showWorldMain() {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    worldMainPage.classList.add('active');
  }
  function showGlobalWorld() {
    loadGlobal();
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    globalWorldPage.classList.add('active');
  }
  function showLocalWorld() {
    loadLocal();
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    localWorldPage.classList.add('active');
  }
  function hideToHome() {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('home-page').classList.add('active');
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.nav === 'home');
    });
  }

  document.querySelectorAll('.world-entry-card').forEach(card => {
    card.addEventListener('click', (e) => {
      const type = card.dataset.type;
      if (type === 'global') showGlobalWorld();
      else if (type === 'local') showLocalWorld();
    });
  });
  if (worldBackBtn) worldBackBtn.addEventListener('click', hideToHome);
  if (globalBackBtn) globalBackBtn.addEventListener('click', showWorldMain);
  if (localBackBtn) localBackBtn.addEventListener('click', showWorldMain);
  if (globalAddBtn) globalAddBtn.addEventListener('click', () => showAddModal('global'));
  if (localAddBtn) localAddBtn.addEventListener('click', () => showAddModal('local'));

  const worldBookBtn = document.getElementById('world-book-btn');
  if (worldBookBtn) worldBookBtn.addEventListener('click', showWorldMain);

  loadGlobal();
  loadLocal();
})();