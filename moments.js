// ========== 朋友圈模块（滑动、头像、点赞、评论、文字卡片简化 + 右侧展开） ==========
(function() {
  const momentsPage = document.getElementById('moments-page');
  const momentsList = document.getElementById('moments-list');
  const momentsBackBtn = document.getElementById('moments-back-btn');
  const momentsPublishBtn = document.getElementById('moments-publish-btn');
  const publishModal = document.getElementById('publish-modal');
  const publishText = document.getElementById('publish-text');
  const publishCardsPreview = document.getElementById('publish-cards-preview');
  const publishAddCard = document.getElementById('publish-add-card');
  const publishCancel = document.getElementById('publish-cancel');
  const publishConfirm = document.getElementById('publish-confirm');

  const coverContainer = document.getElementById('moments-cover');
  const coverImg = document.getElementById('cover-img');
  const profileAvatarImg = document.getElementById('profile-avatar-img');
  const editAvatarBtn = document.getElementById('edit-avatar-btn');
  const profileNickname = document.getElementById('profile-nickname');
  const profileSignature = document.getElementById('profile-signature');

  let momentsData = [];
  let profile = { cover: '', avatar: '', nickname: '我的昵称', signature: '个性签名' };
  let tempCards = [];

  function loadProfile() {
    const stored = localStorage.getItem('moments_profile');
    if (stored) profile = JSON.parse(stored);
    else profile = { cover: '', avatar: '', nickname: '我的昵称', signature: '个性签名' };
    applyProfile();
  }
  function saveProfile() { localStorage.setItem('moments_profile', JSON.stringify(profile)); }
  function applyProfile() {
    if (profile.cover) { coverImg.src = profile.cover; coverImg.style.display = 'block'; }
    else { coverImg.style.display = 'none'; }
    if (profile.avatar) { profileAvatarImg.src = profile.avatar; profileAvatarImg.style.display = 'block'; }
    else { profileAvatarImg.src = ''; profileAvatarImg.style.display = 'none'; }
    profileNickname.textContent = profile.nickname || '我的昵称';
    profileSignature.textContent = profile.signature || '个性签名';
  }
  function changeCover() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const compressed = await window.fileToCompressedBase64(file, 800, 0.7);
      if (compressed) { profile.cover = compressed; saveProfile(); applyProfile(); }
    };
    input.click();
  }
  function changeAvatar() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const compressed = await window.fileToCompressedBase64(file, 200, 0.5);
      if (compressed) { profile.avatar = compressed; saveProfile(); applyProfile(); }
    };
    input.click();
  }
  function editNickname() {
    const newName = prompt('请输入昵称', profile.nickname);
    if (newName && newName.trim()) { profile.nickname = newName.trim(); saveProfile(); applyProfile(); }
  }
  function editSignature() {
    const newSig = prompt('请输入个性签名', profile.signature);
    if (newSig !== null) { profile.signature = newSig.trim(); saveProfile(); applyProfile(); }
  }

  function saveMoments() { localStorage.setItem('moments_data', JSON.stringify(momentsData)); }
  function loadMoments() {
    const stored = localStorage.getItem('moments_data');
    if (stored) momentsData = JSON.parse(stored);
    else momentsData = [
      { id: '1', avatar: profile.avatar || '', name: profile.nickname, text: '欢迎使用朋友圈！', cards: [], timestamp: Date.now() - 86400000, likes: 1, comments: [] }
    ];
    renderMoments();
  }
  function formatTime(timestamp) {
    const diff = Date.now() - timestamp;
    if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
    if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
    const date = new Date(timestamp);
    return `${date.getMonth()+1}月${date.getDate()}日`;
  }

  // 渲染朋友圈（包含评论、文字卡片）
  function renderMoments() {
    if (!momentsList) return;
    momentsList.innerHTML = '';
    const sorted = [...momentsData].sort((a,b) => b.timestamp - a.timestamp);
    sorted.forEach(moment => {
      const item = document.createElement('div');
      item.className = 'moment-item';
      const avatarSrc = moment.avatar ? moment.avatar : (profile.avatar || '');
      const avatarHtml = avatarSrc ? `<img src="${avatarSrc}">` : `<i class="fa fa-user-circle" style="font-size:44px; color:#ccc;"></i>`;
      
      let cardsHtml = '';
      if (moment.cards && moment.cards.length) {
        cardsHtml = '<div class="moment-cards">';
        moment.cards.forEach((card, cardIdx) => {
          const cardContent = card.content || card.title || '';
          cardsHtml += `
            <div class="text-card-wrapper">
              <div class="text-card" data-moment-id="${moment.id}" data-card-index="${cardIdx}" data-content="${window.escapeHtml(cardContent).replace(/"/g, '&quot;')}">
                <i class="fa fa-sticky-note-o card-icon"></i>
                <span class="card-hint">点击查看</span>
              </div>
              <div class="text-card-expand"></div>
            </div>`;
        });
        cardsHtml += '</div>';
      }

      // 评论列表 HTML
      const comments = moment.comments || [];
      let commentsHtml = '';
      if (comments.length > 0) {
        commentsHtml = '<div class="moment-comments">';
        comments.forEach(c => {
          commentsHtml += `<div class="comment-item"><span class="comment-name">${window.escapeHtml(c.name)}</span>: ${window.escapeHtml(c.text)}</div>`;
        });
        commentsHtml += '</div>';
      }

      item.innerHTML = `
        <div class="moment-avatar">${avatarHtml}</div>
        <div class="moment-content">
          <div class="moment-name">${window.escapeHtml(moment.name)}</div>
          <div class="moment-text">${window.escapeHtml(moment.text)}</div>
          ${cardsHtml}
          ${commentsHtml}
          <div class="moment-footer">
            <span class="moment-time">${formatTime(moment.timestamp)}</span>
            <div class="moment-actions">
              <button class="moment-like-btn" data-id="${moment.id}">
                <i class="fa ${moment.likes > 0 ? 'fa-heart' : 'fa-heart-o'}"></i> ${moment.likes > 0 ? moment.likes : ''}
              </button>
              <button class="moment-comment-btn" data-id="${moment.id}">
                <i class="fa fa-comment-o"></i> 评论
              </button>
            </div>
          </div>
        </div>`;

      // 文字卡片点击：右侧滑出文字
      const cards = item.querySelectorAll('.text-card');
      cards.forEach(card => {
        card.addEventListener('click', (e) => {
          e.stopPropagation();
          const content = card.getAttribute('data-content');
          if (!content) return;

          const wrapper = card.closest('.text-card-wrapper');
          const panel = wrapper.querySelector('.text-card-expand');

          if (panel.classList.contains('open')) {
            panel.classList.remove('open');
            return;
          }

          // 关闭所有其他展开的面板
document.querySelectorAll('.text-card-expand.open').forEach(p => p.classList.remove('open'));

// ===== 便签美化：随机背景 + 添加小字 =====
// 先清空面板，安全地放入纯文本
panel.innerHTML = '';
panel.appendChild(document.createTextNode(content));

// 添加右下角斜体小字
const note = document.createElement('span');
note.className = 'expand-note';
note.textContent = '—— a picture';
panel.appendChild(note);

// 随机便签底色（淡黄 #fef9e7 或 淡蓝 #f0f7ff）
const colors = ['#fef9e7', '#f0f7ff'];
const randomColor = colors[Math.floor(Math.random() * colors.length)];
panel.style.backgroundColor = randomColor;
// 根据底色设置顶部装饰条颜色（通过 CSS 变量）
panel.style.setProperty('--bar-color', randomColor === '#fef9e7' ? '#e6cba0' : '#a0c0e0');

// 展开面板
panel.classList.add('open');
        });
      });

      // 点赞按钮
      const likeBtn = item.querySelector('.moment-like-btn');
      likeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleLike(moment.id);
      });

      // 评论按钮
      const commentBtn = item.querySelector('.moment-comment-btn');
      commentBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mid = moment.id;
        Modal.prompt('输入评论内容', '', (commentText) => {
          if (commentText && commentText.trim()) {
            const m = momentsData.find(mt => mt.id === mid);
            if (m) {
              if (!m.comments) m.comments = [];
              m.comments.push({
                name: '我',
                text: commentText.trim(),
                timestamp: Date.now()
              });
              saveMoments();
              renderMoments();
            }
          }
        }, '评论');
      });

      momentsList.appendChild(item);
    });
  }

  function toggleLike(momentId) {
    const moment = momentsData.find(m => m.id === momentId);
    if (moment) { moment.likes = moment.likes ? 0 : 1; saveMoments(); renderMoments(); }
  }

  // 发布朋友圈相关函数
  function openPublishModal() {
    publishText.value = '';
    tempCards = [];
    updateCardsPreview();
    publishModal.style.display = 'flex';
  }
  function closePublishModal() { publishModal.style.display = 'none'; }

  function updateCardsPreview() {
    publishCardsPreview.innerHTML = '';
    tempCards.forEach((card, idx) => {
      const cardDiv = document.createElement('div');
      cardDiv.className = 'text-card';
      cardDiv.style.position = 'relative';
      cardDiv.innerHTML = `
        <button class="remove-card-btn" data-idx="${idx}" style="position:absolute; top:-6px; right:-6px; background:#ff3b30; color:white; border:none; border-radius:50%; width:20px; height:20px; font-size:12px; line-height:1; cursor:pointer;">×</button>`;
      const removeBtn = cardDiv.querySelector('.remove-card-btn');
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        tempCards.splice(idx, 1);
        updateCardsPreview();
      });
      publishCardsPreview.appendChild(cardDiv);
    });
  }

  function addTextCard() {
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.gap = '12px';

    const textarea = document.createElement('textarea');
    textarea.placeholder = '输入卡片描述文字';
    textarea.rows = 4;
    textarea.className = 'modal-textarea';
    container.appendChild(textarea);

    Modal.show({
      title: '添加文字卡片',
      content: container,
      confirmText: '保存',
      cancelText: '取消',
      onConfirm: () => {
        const content = textarea.value.trim();
        if (!content) {
          alert('请输入描述内容');
          return false;
        }
        tempCards.push({ content });
        updateCardsPreview();
        Modal.hide();
        return true;
      }
    });
  }

  function publishMoment() {
    const text = publishText.value.trim();
    if (!text && tempCards.length === 0) {
      Modal.alert('请填写文字或添加卡片');
      return;
    }
    const newMoment = {
      id: Date.now().toString(),
      avatar: profile.avatar || '',
      name: profile.nickname,
      text: text,
      cards: [...tempCards],
      timestamp: Date.now(),
      likes: 0,
      comments: []
    };
    momentsData.push(newMoment);
    saveMoments();
    renderMoments();
    closePublishModal();
  }

  function showMomentsPage() {
    if (momentsPage) {
      momentsPage.classList.add('active');
      document.querySelectorAll('.page').forEach(page => { if (page !== momentsPage) page.classList.remove('active'); });
      renderMoments();
    }
  }
  function hideMomentsPage() {
    if (momentsPage) momentsPage.classList.remove('active');
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    document.getElementById('chat-page')?.classList.add('active');
    if (window.app && window.app.switchTab) {
      window.app.switchTab('discover');
    } else {
      document.querySelector('.tab-btn[data-tab="discover"]')?.click();
    }
  }

  // 事件绑定
  if (momentsBackBtn) momentsBackBtn.addEventListener('click', hideMomentsPage);
  if (momentsPublishBtn) momentsPublishBtn.addEventListener('click', openPublishModal);
  if (coverContainer) coverContainer.addEventListener('click', (e) => {
    if (e.target.closest('.cover-back-btn, .cover-camera-btn')) return;
    changeCover();
  });
  if (publishAddCard) publishAddCard.addEventListener('click', addTextCard);
  if (publishCancel) publishCancel.addEventListener('click', closePublishModal);
  if (publishConfirm) publishConfirm.addEventListener('click', publishMoment);
  if (editAvatarBtn) editAvatarBtn.addEventListener('click', changeAvatar);
  if (profileNickname) profileNickname.addEventListener('click', editNickname);
  if (profileSignature) profileSignature.addEventListener('click', editSignature);

  // 点击圆形头像换头像
  const profileAvatarContainer = document.getElementById('moments-avatar');
  if (profileAvatarContainer) profileAvatarContainer.addEventListener('click', changeAvatar);

  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action="moments"]');
    if (target) { e.preventDefault(); showMomentsPage(); }
  });

  loadProfile();
  loadMoments();
    // ===== 自动发朋友圈：供外部调用 =====
  window.app.generateAutoMoment = async function(convId) {
    const conversations = JSON.parse(localStorage.getItem('wechat_conversations') || '[]');
    const conv = conversations.find(c => c.id === convId);
    if (!conv) return;

    // 获取人设
    let systemPrompt = '';
    if (conv.persona && conv.persona.trim()) systemPrompt += conv.persona;
    if (conv.bindMaskId) {
      const masks = JSON.parse(localStorage.getItem('user_masks') || '[]');
      const mask = masks.find(m => m.id === conv.bindMaskId);
      if (mask && mask.persona && mask.persona.trim()) systemPrompt += (systemPrompt ? '。' : '') + mask.persona;
    }

    // 读取聊天记录
    const storedMsgs = localStorage.getItem(`chat_messages_${convId}`);
    let chatHistory = '';
    if (storedMsgs) {
      const msgs = JSON.parse(storedMsgs);
      const recent = msgs.slice(-10);
      recent.forEach(msg => {
        const role = msg.sender === 'user' ? '用户' : (conv.note || conv.name);
        chatHistory += `${role}: ${msg.text || (msg.image ? '[图片]' : '')}\n`;
      });
    }

    // 世界书
    let worldContent = '';
    try {
      const globalWorld = JSON.parse(localStorage.getItem('global_world_book') || '[]');
      if (globalWorld.length) {
        worldContent += '【全局世界书】\n';
        globalWorld.forEach(e => worldContent += `- ${e.title}: ${e.content}\n`);
      }
      const localWorld = JSON.parse(localStorage.getItem('local_world_book') || '[]');
      const boundLocal = localWorld.filter(e => e.roleId === convId);
      if (boundLocal.length) {
        worldContent += '【专属记忆】\n';
        boundLocal.forEach(e => worldContent += `- ${e.title}: ${e.content}\n`);
      }
    } catch(e) {}

    const userPrompt = systemPrompt
      ? `你的设定：${systemPrompt}。请以角色身份发一条朋友圈动态，纯文本，不超过140字。近期聊天记录：\n${chatHistory}`
      : `请模拟角色发一条朋友圈动态，纯文本，不超过140字。近期聊天记录：\n${chatHistory}`;

    const apiConfig = (() => {
      const config = localStorage.getItem('apiConfig');
      if (config) {
        try {
          const parsed = JSON.parse(config);
          let apiKey = parsed.apiKey || '';
          if (parsed.apiKeyEncoded) { try { apiKey = atob(apiKey); } catch(e) {} }
          return { ...parsed, apiKey };
        } catch(e) {}
      }
      return null;
    })();

    if (apiConfig && apiConfig.apiKey && apiConfig.baseUrl && apiConfig.model) {
      try {
        const response = await fetch(`${apiConfig.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiConfig.apiKey}` },
          body: JSON.stringify({
            model: apiConfig.model,
            messages: [
              { role: 'system', content: worldContent || '' },
              { role: 'user', content: userPrompt }
            ],
            temperature: 0.9,
            max_tokens: 200
          })
        });
        if (response.ok) {
          const data = await response.json();
          const text = data.choices?.[0]?.message?.content?.trim();
          if (text) {
            const newMoment = {
              id: 'auto_' + Date.now(),
              avatar: conv.avatar || '',
              name: conv.note || conv.name || '角色',
              text: text,
              cards: [],
              timestamp: Date.now(),
              likes: 0,
              comments: []
            };
            const momentsData = JSON.parse(localStorage.getItem('moments_data') || '[]');
            momentsData.push(newMoment);
            localStorage.setItem('moments_data', JSON.stringify(momentsData));
            if (document.getElementById('moments-page')?.classList.contains('active')) {
              renderMoments();
            }
          }
        }
      } catch(e) {
        console.warn('自动发朋友圈API调用失败', e);
      }
    }
  };

  // 暴露 renderMoments 以便自动发帖时刷新页面
  window.app.renderMoments = renderMoments;
})();