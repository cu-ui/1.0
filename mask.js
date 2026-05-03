// ========== 面具模块（优化版） ==========
(function() {
  const maskPage = document.getElementById('mask-page');
  const maskList = document.getElementById('mask-list');
  const maskBackBtn = document.getElementById('mask-back-btn');
  const maskAddBtn = document.getElementById('mask-add-btn');

  let masks = [];

  function saveMasks() {
    localStorage.setItem('user_masks', JSON.stringify(masks));
  }

  function loadMasks() {
    const stored = localStorage.getItem('user_masks');
    if (stored) {
      masks = JSON.parse(stored);
    } else {
      masks = [
        { id: '1', avatar: '', name: '温柔体贴', persona: '你总是关心他人，说话温和。' },
        { id: '2', avatar: '', name: '幽默风趣', persona: '你喜欢开玩笑，让气氛轻松。' }
      ];
      saveMasks();
    }
    renderMaskList();
  }

  function renderMaskList() {
    if (!maskList) return;
    maskList.innerHTML = '';
    if (masks.length === 0) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'empty-mask';
      emptyDiv.textContent = '暂无面具，点击右上角+添加';
      maskList.appendChild(emptyDiv);
      return;
    }
    masks.forEach(mask => {
      const item = document.createElement('div');
      item.className = 'mask-item';
      item.dataset.id = mask.id;
      let avatarHtml = '';
      if (mask.avatar && mask.avatar.startsWith('data:image')) {
        avatarHtml = `<img src="${mask.avatar}" style="width: 48px; height: 48px; border-radius: 50%; object-fit: cover;">`;
      } else {
        avatarHtml = `<div class="mask-default-avatar"><i class="fa fa-user-circle"></i></div>`;
      }
      item.innerHTML = `
        <div class="mask-avatar">${avatarHtml}</div>
        <div class="mask-info">
          <div class="mask-name">${window.escapeHtml(mask.name)}</div>
          <div class="mask-persona">${window.escapeHtml(mask.persona)}</div>
        </div>
      `;
      item.addEventListener('click', () => editMask(mask.id));
      maskList.appendChild(item);
    });
  }

  function deleteMask(id) {
    document.querySelectorAll('.modal-overlay').forEach(overlay => overlay.remove());
    if (window.Modal && window.Modal.currentOverlay) {
      window.Modal.currentOverlay = null;
    }
    masks = masks.filter(m => m.id !== id);
    saveMasks();
    renderMaskList();
  }

  function editMask(id) {
    const mask = masks.find(m => m.id === id);
    if (!mask) return;

    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.gap = '16px';

    const avatarSection = document.createElement('div');
    avatarSection.style.display = 'flex';
    avatarSection.style.alignItems = 'center';
    avatarSection.style.gap = '12px';
    avatarSection.style.flexWrap = 'wrap';
    
    const avatarPreview = document.createElement('div');
    avatarPreview.style.width = '60px';
    avatarPreview.style.height = '60px';
    avatarPreview.style.borderRadius = '50%';
    avatarPreview.style.backgroundColor = '#f0f0f0';
    avatarPreview.style.display = 'flex';
    avatarPreview.style.alignItems = 'center';
    avatarPreview.style.justifyContent = 'center';
    avatarPreview.style.overflow = 'hidden';
    avatarPreview.style.cursor = 'pointer';
    if (mask.avatar && mask.avatar.startsWith('data:image')) {
      avatarPreview.innerHTML = `<img src="${mask.avatar}" style="width:100%; height:100%; object-fit:cover;">`;
    } else {
      avatarPreview.innerHTML = '<i class="fa fa-user-circle" style="font-size: 48px; color:#aaa;"></i>';
    }
    
    const uploadBtn = document.createElement('button');
    uploadBtn.textContent = '更换头像';
    uploadBtn.type = 'button';
    uploadBtn.className = 'data-action-btn';
    uploadBtn.style.padding = '6px 12px';
    uploadBtn.style.fontSize = '12px';
    
    avatarSection.appendChild(avatarPreview);
    avatarSection.appendChild(uploadBtn);
    
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';
    avatarSection.appendChild(fileInput);
    
    let selectedAvatar = mask.avatar || null;
    
    uploadBtn.addEventListener('click', () => {
      fileInput.click();
    });
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const compressed = await window.fileToCompressedBase64(file, 200, 0.5);
      if (compressed) {
        selectedAvatar = compressed;
        avatarPreview.innerHTML = `<img src="${selectedAvatar}" style="width:100%; height:100%; object-fit:cover;">`;
      }
    });
    
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = mask.name;
    nameInput.placeholder = '面具名称';
    nameInput.className = 'modal-input';
    nameInput.autocomplete = 'off';
    
    const personaInput = document.createElement('textarea');
    personaInput.value = mask.persona;
    personaInput.placeholder = '人物设定';
    personaInput.className = 'modal-textarea';
    personaInput.rows = 3;
    
    container.appendChild(avatarSection);
    container.appendChild(nameInput);
    container.appendChild(personaInput);
    
    const deleteBtn = document.createElement('button');
    deleteBtn.textContent = '删除面具';
    deleteBtn.style.background = '#f7928d';
    deleteBtn.style.color = 'white';
    deleteBtn.style.border = 'none';
    deleteBtn.style.padding = '10px';
    deleteBtn.style.borderRadius = '30px';
    deleteBtn.style.marginTop = '8px';
    deleteBtn.style.cursor = 'pointer';
    container.appendChild(deleteBtn);
    
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm(`确定删除面具“${mask.name}”吗？`)) {
        deleteMask(mask.id);
      }
    });
    
    Modal.show({
      title: '编辑面具',
      content: container,
      confirmText: '保存修改',
      cancelText: '取消',
      onConfirm: () => {
        const newName = nameInput.value.trim();
        const newPersona = personaInput.value.trim();
        if (!newName) {
          Modal.alert('面具名称不能为空');
          return;
        }
        mask.name = newName;
        mask.persona = newPersona;
        mask.avatar = selectedAvatar || '';
        saveMasks();
        renderMaskList();
        Modal.hide();
      },
      onCancel: () => {}
    });
  }

  function addMask() {
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.gap = '16px';

    const avatarSection = document.createElement('div');
    avatarSection.style.display = 'flex';
    avatarSection.style.alignItems = 'center';
    avatarSection.style.gap = '12px';
    avatarSection.style.flexWrap = 'wrap';
    
    const avatarPreview = document.createElement('div');
    avatarPreview.style.width = '60px';
    avatarPreview.style.height = '60px';
    avatarPreview.style.borderRadius = '50%';
    avatarPreview.style.backgroundColor = '#f0f0f0';
    avatarPreview.style.display = 'flex';
    avatarPreview.style.alignItems = 'center';
    avatarPreview.style.justifyContent = 'center';
    avatarPreview.style.overflow = 'hidden';
    avatarPreview.style.cursor = 'pointer';
    avatarPreview.innerHTML = '<i class="fa fa-user-circle" style="font-size: 48px; color:#aaa;"></i>';
    
    const uploadBtn = document.createElement('button');
    uploadBtn.textContent = '选择头像';
    uploadBtn.type = 'button';
    uploadBtn.className = 'data-action-btn';
    uploadBtn.style.padding = '6px 12px';
    uploadBtn.style.fontSize = '12px';
    
    avatarSection.appendChild(avatarPreview);
    avatarSection.appendChild(uploadBtn);
    
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';
    avatarSection.appendChild(fileInput);
    
    let selectedAvatar = null;
    
    uploadBtn.addEventListener('click', () => {
      fileInput.click();
    });
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const compressed = await window.fileToCompressedBase64(file, 200, 0.5);
      if (compressed) {
        selectedAvatar = compressed;
        avatarPreview.innerHTML = `<img src="${selectedAvatar}" style="width:100%; height:100%; object-fit:cover;">`;
      }
    });
    
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.placeholder = '面具名称（例如：温柔体贴）';
    nameInput.className = 'modal-input';
    nameInput.autocomplete = 'off';
    
    const personaInput = document.createElement('textarea');
    personaInput.placeholder = '人物设定（例如：你总是关心他人，说话温和）';
    personaInput.className = 'modal-textarea';
    personaInput.rows = 3;
    
    container.appendChild(avatarSection);
    container.appendChild(nameInput);
    container.appendChild(personaInput);
    
    Modal.show({
      title: '添加面具',
      content: container,
      confirmText: '保存',
      cancelText: '取消',
      onConfirm: () => {
        const name = nameInput.value.trim();
        const persona = personaInput.value.trim();
        if (!name) {
          Modal.alert('面具名称不能为空');
          return;
        }
        const newMask = {
          id: Date.now().toString(),
          avatar: selectedAvatar || '',
          name: name,
          persona: persona
        };
        masks.push(newMask);
        saveMasks();
        renderMaskList();
        Modal.hide();
      },
      onCancel: () => {}
    });
  }

  function showMaskPage() {
    loadMasks();
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    maskPage.classList.add('active');
  }

  function hideMaskPage() {
    maskPage.classList.remove('active');
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    document.getElementById('chat-page')?.classList.add('active');
    if (window.app && window.app.switchTab) {
      window.app.switchTab('me');
    } else {
      document.querySelector('.tab-btn[data-tab="me"]')?.click();
    }
  }

  if (maskBackBtn) maskBackBtn.addEventListener('click', hideMaskPage);
  if (maskAddBtn) maskAddBtn.addEventListener('click', addMask);

  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action="mask"]');
    if (target) {
      e.preventDefault();
      showMaskPage();
    }
  });

  loadMasks();
})();