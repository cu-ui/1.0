// ========== 聊天模块（优化版：统一样式切换、压缩图片、简化返回） ==========
(function() {
  // DOM 元素
  const convListView = document.getElementById('conversation-list-view');
  const chatDetailView = document.getElementById('chat-detail-view');
  const convListEl = document.getElementById('conversation-list');
  const backToListBtn = document.getElementById('back-to-list-btn');
  const chatDetailTitle = document.getElementById('chat-detail-title');
  const chatMessages = document.getElementById('chat-messages');
  const chatInput = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-btn');
  const plusBtn = document.getElementById('plus-btn');
  const magicBtn = document.getElementById('magic-btn');
  const plusPanel = document.getElementById('plus-panel');
  const emojiPanel = document.getElementById('emoji-panel');
  const chatMenuBtn = document.getElementById('chat-menu-btn');
  const newConvBtn = document.getElementById('new-conversation-btn');
  const tabbar = document.querySelector('.wechat-tabbar');

  // 聊天设置页面元素
  const chatSettingsPage = document.getElementById('chat-settings-page');
  const chatSettingsBack = document.getElementById('chat-settings-back');
  const roleSettingItem = document.getElementById('role-setting-item');
  const roleNameDisplay = document.getElementById('role-name-display');
  const maskSettingItem = document.getElementById('mask-setting-item');
  const currentMaskName = document.getElementById('current-mask-name');
  const bgSettingItem = document.getElementById('bg-setting-item');
  const bgPreviewText = document.getElementById('bg-preview-text');
  const inviteSwitch = document.getElementById('invite-switch');
  
  // 自动发朋友圈元素
  const autoPostSwitch = document.getElementById('auto-post-switch');
  const autoPostFrequency = document.getElementById('auto-post-frequency');
  const autoPostFreqDisplay = document.getElementById('auto-post-freq-display');
  const autoPostFrequencyItem = document.getElementById('auto-post-frequency-item');

  // 添加好友页面元素
  const newFriendPage = document.getElementById('new-friend-page');
  const friendBackBtn = document.getElementById('friend-back-btn');
  const friendSaveBtn = document.getElementById('friend-save-btn');
  const friendNameInput = document.getElementById('friend-name');
  const friendNoteInput = document.getElementById('friend-note');
  const friendPersonaInput = document.getElementById('friend-persona');
  const friendGreetingInput = document.getElementById('friend-greeting');
  const friendAvatarImg = document.getElementById('friend-avatar-img');
  const avatarPlaceholder = document.querySelector('#friend-avatar-picker .avatar-placeholder');
  const uploadAvatarBtn = document.getElementById('upload-avatar-btn');
  const friendAvatarInput = document.getElementById('friend-avatar-input');

  // 数据
  let conversations = [];
  let currentConversationId = null;
  let messages = [];
  let originalTitle = '';

  // 辅助函数
  function saveConversations() {
    localStorage.setItem('wechat_conversations', JSON.stringify(conversations));
  }

  function saveCurrentMessages() {
    if (currentConversationId) {
      localStorage.setItem(`chat_messages_${currentConversationId}`, JSON.stringify(messages));
      const conv = conversations.find(c => c.id === currentConversationId);
      if (conv && messages.length > 0) {
        const lastMsg = messages[messages.length-1];
        conv.lastMsg = lastMsg.recalled ? '[撤回]' : (lastMsg.image ? '[图片]' : lastMsg.text);
        conv.lastTime = new Date(lastMsg.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
        saveConversations();
        renderConversationList();
      }
    }
  }

  function loadMessages(conversationId) {
    const stored = localStorage.getItem(`chat_messages_${conversationId}`);
    if (stored) {
      messages = JSON.parse(stored);
    } else {
      messages = [{ text: '你好！我是 AI 助手，有什么可以帮你？', sender: 'bot', timestamp: Date.now() }];
      saveCurrentMessages();
    }
    renderMessages();
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      Modal.alert('已复制');
    } catch (err) {
      Modal.prompt('复制以下内容（手动选择复制）', text, (copyText) => {
        if (copyText) navigator.clipboard.writeText(copyText);
      }, '复制');
    }
  }

  function recallMessage(index) {
    const msg = messages[index];
    if (!msg || msg.sender !== 'user') return;
    const now = Date.now();
    if (now - msg.timestamp > 120000) {
      Modal.alert('只能撤回2分钟内发送的消息');
      return;
    }
    let originalText = msg.text || '';
    if (msg.image) {
      originalText = '';
      Modal.alert('图片消息已撤回，无法重新编辑。');
    }
    messages[index] = {
      recalled: true,
      text: '你撤回了一条消息',
      sender: 'user',
      timestamp: msg.timestamp
    };
    saveCurrentMessages();
    renderMessages();
    if (originalText) {
      chatInput.value = originalText;
      adjustTextareaHeight();
      chatInput.focus();
    } else {
      chatInput.value = '';
      adjustTextareaHeight();
    }
  }

  async function regenerateBotMessage(index) {
    const msg = messages[index];
    if (!msg || msg.sender !== 'bot') return;
    let lastUserMsgIndex = -1;
    for (let i = index - 1; i >= 0; i--) {
      if (messages[i].sender === 'user') {
        lastUserMsgIndex = i;
        break;
      }
    }
    if (lastUserMsgIndex === -1) {
      Modal.alert('无法重回：没有找到对应的用户消息');
      return;
    }
    const userMsg = messages[lastUserMsgIndex];
    const userText = userMsg.text || (userMsg.image ? '[图片]' : '');
    messages.splice(index, messages.length - index);
    saveCurrentMessages();
    renderMessages();
    if (currentConversationId === 'ai_assistant') {
      if (userMsg.image && !userMsg.text) {
        await botReply('[图片]');
      } else if (userText) {
        await botReply(userText);
      }
    }
  }

  function setTypingStatus(isTyping) {
    if (!chatDetailTitle) return;
    if (isTyping) {
      if (chatDetailTitle.textContent === '对方正在输入...') return;
      originalTitle = chatDetailTitle.textContent;
      chatDetailTitle.textContent = '对方正在输入...';
    } else {
      if (originalTitle) {
        chatDetailTitle.textContent = originalTitle;
        originalTitle = '';
      } else {
        const conv = conversations.find(c => c.id === currentConversationId);
        if (conv) {
          const displayName = conv.note || conv.name || '聊天';
          chatDetailTitle.textContent = displayName;
        }
      }
    }
  }

  // 核心：渲染消息（带双方头像）
  function renderMessages() {
    if (!chatMessages) return;
    chatMessages.innerHTML = '';
    
    const conv = conversations.find(c => c.id === currentConversationId);
    let roleAvatar = '';
    let userAvatar = '';
    if (conv) {
      roleAvatar = conv.avatar || '';
      const maskId = conv.bindMaskId;
      if (maskId) {
        const masks = JSON.parse(localStorage.getItem('user_masks') || '[]');
        const mask = masks.find(m => m.id === maskId);
        if (mask && mask.avatar) userAvatar = mask.avatar;
      }
    }

    messages.forEach((msg, idx) => {
      const wrapper = document.createElement('div');
      wrapper.className = `message-wrapper ${msg.sender === 'user' ? 'user' : 'bot'}`;
      
      const avatarDiv = document.createElement('div');
      avatarDiv.className = 'message-avatar';
      let avatarImg = null;
      if (msg.sender === 'user') {
        if (userAvatar) {
          avatarImg = document.createElement('img');
          avatarImg.src = userAvatar;
        } else {
          avatarDiv.innerHTML = '<div class="default-avatar"><i class="fa fa-user-circle"></i></div>';
        }
      } else {
        if (roleAvatar) {
          avatarImg = document.createElement('img');
          avatarImg.src = roleAvatar;
        } else {
          avatarDiv.innerHTML = '<div class="default-avatar"><i class="fa fa-user-circle"></i></div>';
        }
      }
      if (avatarImg) avatarDiv.appendChild(avatarImg);
      
      const bubbleDiv = document.createElement('div');
      bubbleDiv.className = 'message-bubble';
      const msgDiv = document.createElement('div');
      msgDiv.classList.add('message', msg.sender === 'user' ? 'user-message' : 'bot-message');
      
      if (msg.recalled) {
        msgDiv.style.opacity = '0.6';
        msgDiv.style.fontStyle = 'italic';
        const textSpan = document.createElement('div');
        textSpan.textContent = msg.text;
        msgDiv.appendChild(textSpan);
      } else {
        if (msg.image) {
          const img = document.createElement('img');
          img.src = msg.image;
          img.classList.add('message-image');
          msgDiv.appendChild(img);
        }
        if (msg.text) {
          const textSpan = document.createElement('div');
          textSpan.textContent = msg.text;
          msgDiv.appendChild(textSpan);
        }
      }
      
      bubbleDiv.appendChild(msgDiv);
      
      if (msg.sender === 'user') {
        wrapper.appendChild(avatarDiv);
        wrapper.appendChild(bubbleDiv);
      } else {
        wrapper.appendChild(avatarDiv);
        wrapper.appendChild(bubbleDiv);
      }
      
      msgDiv.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (msg.recalled) {
          Modal.alert('消息已撤回，无法操作');
          return;
        }
        if (msg.sender === 'user') {
          const now = Date.now();
          if (now - msg.timestamp <= 120000) {
            Modal.confirm('撤回这条消息？（2分钟内可撤回）', () => {
              recallMessage(idx);
            }, null, '撤回');
            return;
          } else {
            Modal.confirm('选择操作：', () => {
              const textToCopy = msg.text || (msg.image ? '[图片]' : '');
              if (textToCopy) copyText(textToCopy);
              else Modal.alert('无可复制内容');
            }, () => {
              messages.splice(idx, 1);
              saveCurrentMessages();
              renderMessages();
            }, '复制或删除');
            return;
          }
        } else {
          Modal.prompt('选择操作：\n1-复制消息\n2-删除消息\n3-重回（删除本条及之后所有，并重新生成回复）', '1', (choice) => {
            if (!choice) return;
            choice = choice.trim();
            if (choice === '1') {
              const textToCopy = msg.text || (msg.image ? '[图片]' : '');
              if (textToCopy) copyText(textToCopy);
              else Modal.alert('无可复制内容');
            } else if (choice === '2') {
              Modal.confirm('确定删除这条消息？', () => {
                messages.splice(idx, 1);
                saveCurrentMessages();
                renderMessages();
              }, null, '删除');
            } else if (choice === '3') {
              Modal.confirm('重回将删除本条及之后所有消息，并重新生成回复，确定吗？', () => {
                regenerateBotMessage(idx);
              }, null, '重回');
            } else {
              Modal.alert('无效选择');
            }
          }, '操作');
        }
      });
      
      chatMessages.appendChild(wrapper);
    });
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  async function addMessage(text, sender, imageBase64 = null, isRegenerate = false) {
    const msg = { text: text || '', sender, timestamp: Date.now() };
    if (imageBase64) msg.image = imageBase64;
    messages.push(msg);
    renderMessages();
    saveCurrentMessages();
  }

  function getApiConfig() {
    const config = localStorage.getItem('apiConfig');
    if (config) {
      try {
        const parsed = JSON.parse(config);
        let apiKey = parsed.apiKey || '';
        if (parsed.apiKeyEncoded) {
          try { apiKey = atob(apiKey); } catch(e) {}
        }
        return { ...parsed, apiKey };
      } catch(e) {}
    }
    return null;
  }

  async function localBotReply(userText) {
    await new Promise(r => setTimeout(r, 500));
    let reply = '';
    if (userText === '[图片]') {
      reply = '收到一张图片，但我无法查看，你可以描述一下。';
    } else {
      if (userText.includes('你好')) reply = '你好呀！有什么可以帮你的？';
      else if (userText.includes('天气')) reply = '今天天气不错，适合出门散步。';
      else if (userText.includes('设置')) reply = '你可以在“设置”页面修改昵称和主题。';
      else reply = '我是测试 AI，暂时只会简单回复。';
    }
    await addMessage(reply, 'bot');
  }

    async function botReply(userText) {
    setTypingStatus(true);
    const apiConfig = getApiConfig();

    // ===== 获取当前会话的角色人物设定和绑定面具设定 =====
    let systemPrompt = '';
    const currentConv = conversations.find(c => c.id === currentConversationId);
    if (currentConv) {
      const parts = [];
      // 1. 角色自身的人物设定（persona）
      if (currentConv.persona && currentConv.persona.trim()) {
        parts.push(currentConv.persona);
      }
      // 2. 绑定的面具设定（mask.persona）
      if (currentConv.bindMaskId) {
        const masks = JSON.parse(localStorage.getItem('user_masks') || '[]');
        const mask = masks.find(m => m.id === currentConv.bindMaskId);
        if (mask && mask.persona && mask.persona.trim()) {
          parts.push(mask.persona);
        }
      }
      if (parts.length > 0) {
        systemPrompt = parts.join('。') + '。请按照以上设定来回答。';
      }
    }

    // ========== 读取世界书内容（不截断，只提示过长） ==========
    let worldContent = '';
    try {
      // 全局世界书
      const globalWorld = JSON.parse(localStorage.getItem('global_world_book') || '[]');
      if (globalWorld.length) {
        worldContent += '【全局世界书】\n';
        globalWorld.forEach(entry => {
          const category = entry.category ? ` (${entry.category})` : '';
          worldContent += `- ${entry.title}${category}: ${entry.content}\n`;
        });
      }
      // 局部世界书（绑定当前角色）
      const localWorld = JSON.parse(localStorage.getItem('local_world_book') || '[]');
      const boundLocal = localWorld.filter(entry => entry.roleId === currentConversationId);
      if (boundLocal.length) {
        worldContent += '【专属记忆】\n';
        boundLocal.forEach(entry => {
          const category = entry.category ? ` (${entry.category})` : '';
          worldContent += `- ${entry.title}${category}: ${entry.content}\n`;
        });
      }
    } catch(e) {
      console.warn('读取世界书失败', e);
    }

    // 过长提示（不截断）
    const MAX_WARN_LEN = 3000;
    if (worldContent && worldContent.length > MAX_WARN_LEN) {
      Modal.alert(`⚠️ 世界书内容较长（${worldContent.length} 字符），可能导致 AI 响应失败。建议精简内容。\n\n已尝试完整发送，请注意模型上下文限制。`);
    }

    // 将世界书内容合并到 systemPrompt 中
    if (worldContent) {
      if (systemPrompt) {
        systemPrompt = systemPrompt + '\n\n' + worldContent;
      } else {
        systemPrompt = worldContent;
      }
    }

    if (apiConfig && apiConfig.apiKey && apiConfig.baseUrl && apiConfig.model) {
      const historyMessages = [];
      if (systemPrompt) {
        historyMessages.push({ role: 'system', content: systemPrompt });
      }
      const maxHistory = 10;
      const recentMessages = messages.slice(-maxHistory);
      for (const msg of recentMessages) {
        if (msg.recalled) continue;
        historyMessages.push({
          role: msg.sender === 'user' ? 'user' : 'assistant',
          content: msg.image ? '[图片]' : (msg.text || '')
        });
      }
      if (historyMessages.length === 0 || historyMessages[historyMessages.length-1].role !== 'user') {
        historyMessages.push({ role: 'user', content: userText });
      }
      try {
        const response = await fetch(`${apiConfig.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiConfig.apiKey}`
          },
          body: JSON.stringify({
            model: apiConfig.model,
            messages: historyMessages,
            stream: false,
            temperature: apiConfig.temperature !== undefined ? apiConfig.temperature : 1.0
          })
        });
        if (response.ok) {
          const data = await response.json();
          if (data.choices && data.choices[0] && data.choices[0].message) {
            const reply = data.choices[0].message.content;
            await addMessage(reply, 'bot');
            setTypingStatus(false);
            return;
          }
        }
        throw new Error('API响应异常');
      } catch (err) {
        console.warn('API调用失败，使用本地回复:', err);
        await localBotReply(userText);
        setTypingStatus(false);
        return;
      }
    } else {
      await localBotReply(userText);
      setTypingStatus(false);
    }
  }

  let pendingImage = null;
  async function sendMessage() {
  let text = chatInput.value.trim();
  if (!text && !pendingImage) return;
  if (pendingImage) {
    // setTypingStatus(true);  // 已删除
    await addMessage('', 'user', pendingImage);
    pendingImage = null;
    chatInput.placeholder = '输入消息...';
  }
  if (text) {
    // setTypingStatus(true);  // 已删除
    await addMessage(text, 'user');
    chatInput.value = '';
    adjustTextareaHeight();
  }
}

  function handleImageUpload() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const compressed = await window.fileToCompressedBase64(file, 400, 0.6);
      if (compressed) {
        pendingImage = compressed;
        chatInput.placeholder = '已选择图片，点击发送...';
        chatInput.focus();
      }
    };
    input.click();
  }

  function insertEmoji(emoji) {
    const start = chatInput.selectionStart;
    const end = chatInput.selectionEnd;
    const text = chatInput.value;
    chatInput.value = text.substring(0, start) + emoji + text.substring(end);
    chatInput.focus();
    chatInput.selectionStart = chatInput.selectionEnd = start + emoji.length;
    adjustTextareaHeight();
  }

  function adjustTextareaHeight() {
    chatInput.style.height = 'auto';
    chatInput.style.height = Math.min(chatInput.scrollHeight, 100) + 'px';
  }

  function renderConversationList() {
    if (!convListEl) return;
    convListEl.innerHTML = '';
    conversations.forEach(conv => {
      const item = document.createElement('div');
      item.className = 'conversation-item';
      item.dataset.id = conv.id;
      let avatarHtml = '';
      if (conv.avatar && conv.avatar.startsWith('data:image')) {
        avatarHtml = `<img src="${conv.avatar}" style="width:48px; height:48px; border-radius:50%; object-fit:cover;">`;
      } else {
        avatarHtml = `<i class="fa fa-user-circle"></i>`;
      }
      const displayName = conv.note || conv.name;
      item.innerHTML = `
        <div class="conv-avatar">${avatarHtml}</div>
        <div class="conv-info">
          <div class="conv-name">${window.escapeHtml(displayName)}</div>
          <div class="conv-last-msg">${window.escapeHtml(conv.lastMsg || '暂无消息')}</div>
        </div>
        <div class="conv-time">${conv.lastTime || ''}</div>
        <button class="conv-delete" data-id="${conv.id}"><i class="fa fa-trash-o"></i></button>
      `;
      const deleteBtn = item.querySelector('.conv-delete');
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        Modal.confirm(`删除会话“${displayName}”？聊天记录也会被删除。`, () => {
          deleteConversation(conv.id);
        }, null, '删除会话');
      });
      item.addEventListener('click', () => openConversation(conv.id));
      convListEl.appendChild(item);
    });
  }

  function deleteConversation(convId) {
    conversations = conversations.filter(c => c.id !== convId);
    saveConversations();
    localStorage.removeItem(`chat_messages_${convId}`);
    if (currentConversationId === convId) {
      backToConversationList();
    }
    renderConversationList();
  }

  function openConversation(convId) {
    currentConversationId = convId;
    const conv = conversations.find(c => c.id === convId);
    if (conv) {
      const displayName = conv.note || conv.name || '聊天';
      originalTitle = displayName;
      chatDetailTitle.textContent = displayName;
      loadMessages(convId);
      convListView.classList.remove('active-view');
      chatDetailView.classList.add('active-view');
      if (tabbar) tabbar.style.display = 'none';
      chatInput.value = '';
      pendingImage = null;
      chatInput.placeholder = '输入消息...';
      adjustTextareaHeight();
      setTypingStatus(false);
      const bgKey = `chat_bg_${convId}`;
      const bgImage = localStorage.getItem(bgKey);
      if (bgImage) {
        chatMessages.style.backgroundImage = `url(${bgImage})`;
        chatMessages.style.backgroundSize = 'cover';
        chatMessages.style.backgroundPosition = 'center';
      } else {
        chatMessages.style.backgroundImage = '';
      }
    }
  }

  function backToConversationList() {
    convListView.classList.add('active-view');
    chatDetailView.classList.remove('active-view');
    currentConversationId = null;
    renderConversationList();
    if (tabbar) tabbar.style.display = 'flex';
    setTypingStatus(false);
  }

  function initConversations() {
    const stored = localStorage.getItem('wechat_conversations');
    if (stored) {
      conversations = JSON.parse(stored);
    } else {
      conversations = [
        { id: 'ai_assistant', name: 'AI 助手', avatar: '', lastMsg: '你好！我是 AI 助手', lastTime: new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) }
      ];
      saveConversations();
    }
    renderConversationList();
        // 初始化所有角色的自动发帖定时器
    conversations.forEach(conv => {
      const config = getAutoPostConfig(conv.id);
      if (config.enabled) startAutoPostTimer(conv.id, config.frequency);
    });
  }

  // 添加好友页面逻辑
  window.friendPageReturnTo = 'chatPage';

  function showNewFriendPage() {
    friendNameInput.value = '';
    friendNoteInput.value = '';
    friendPersonaInput.value = '';
    friendGreetingInput.value = '';
    friendAvatarImg.src = '';
    friendAvatarImg.style.display = 'none';
    if (avatarPlaceholder) avatarPlaceholder.style.display = 'flex';
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    newFriendPage.classList.add('active');
  }

  function hideNewFriendPage() {
    newFriendPage.classList.remove('active');
    const returnTo = window.friendPageReturnTo || 'chatPage';
    window.editingFriendId = null;
    window.friendPageReturnTo = 'chatPage';

    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));

    if (returnTo === 'chatSettings') {
      openChatSettings();
    } else {
      document.getElementById('chat-page')?.classList.add('active');
      if (currentConversationId) openConversation(currentConversationId);
      else backToConversationList();
      document.querySelector('.tab-btn[data-tab="wechat"]')?.click();
    }
  }

  function saveNewFriend() {
    const name = friendNameInput.value.trim();
    if (!name) {
      Modal.alert('请填写角色名字');
      return;
    }
    const note = friendNoteInput.value.trim();
    const persona = friendPersonaInput.value.trim();
    const greeting = friendGreetingInput.value.trim();
    let avatarBase64 = '';
    if (friendAvatarImg.src && friendAvatarImg.style.display !== 'none') {
      avatarBase64 = friendAvatarImg.src;
    }
    if (window.editingFriendId) {
      const conv = conversations.find(c => c.id === window.editingFriendId);
      if (conv) {
        conv.name = name;
        conv.note = note;
        conv.persona = persona;
        conv.greeting = greeting;
        conv.avatar = avatarBase64;
        if (greeting && (!conv.lastMsg || conv.lastMsg === '新朋友')) {
          conv.lastMsg = greeting;
        }
        saveConversations();
        renderConversationList();
        if (currentConversationId === window.editingFriendId) {
          const displayName = note || name || '聊天';
          chatDetailTitle.textContent = displayName;
          originalTitle = displayName;
        }
      }
      hideNewFriendPage();
    } else {
      const id = 'friend_' + Date.now();
      const newConv = {
        id: id,
        name: name,
        note: note,
        persona: persona,
        greeting: greeting,
        avatar: avatarBase64,
        lastMsg: greeting ? greeting : '新朋友',
        lastTime: new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})
      };
      conversations.push(newConv);
      saveConversations();
      renderConversationList();
      if (greeting) {
        const initMessages = [{ text: greeting, sender: 'bot', timestamp: Date.now() }];
        localStorage.setItem(`chat_messages_${id}`, JSON.stringify(initMessages));
      } else {
        localStorage.removeItem(`chat_messages_${id}`);
      }
      hideNewFriendPage();
      openConversation(id);
    }
  }

  function handleAvatarUpload() {
    friendAvatarInput.click();
  }
  friendAvatarInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const compressed = await window.fileToCompressedBase64(file, 200, 0.5);
    if (compressed) {
      friendAvatarImg.src = compressed;
      friendAvatarImg.style.display = 'block';
      if (avatarPlaceholder) avatarPlaceholder.style.display = 'none';
    }
  });

  if (friendBackBtn) friendBackBtn.addEventListener('click', hideNewFriendPage);
  if (friendSaveBtn) friendSaveBtn.addEventListener('click', saveNewFriend);
  if (uploadAvatarBtn) uploadAvatarBtn.addEventListener('click', handleAvatarUpload);
  if (newConvBtn) newConvBtn.onclick = () => {
    window.friendPageReturnTo = 'chatPage';
    showNewFriendPage();
  };

  // 底部 Tab 切换函数
  function switchTab(tabId) {
    const allViews = document.querySelectorAll('.chat-view');
    allViews.forEach(view => view.classList.remove('active-view'));
    if (tabId === 'wechat') {
      convListView.classList.add('active-view');
      chatDetailView.classList.remove('active-view');
      currentConversationId = null;
      renderConversationList();
      if (tabbar) tabbar.style.display = 'flex';
    } else if (tabId === 'contacts') {
      document.getElementById('contacts-view').classList.add('active-view');
      if (tabbar) tabbar.style.display = 'flex';
    } else if (tabId === 'discover') {
      document.getElementById('discover-view').classList.add('active-view');
      if (tabbar) tabbar.style.display = 'flex';
    } else if (tabId === 'me') {
      document.getElementById('me-view').classList.add('active-view');
      if (tabbar) tabbar.style.display = 'flex';
    }
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
  }

  // 聊天设置页面逻辑
  function openChatSettings() {
    if (!currentConversationId) {
      Modal.alert('请先打开一个聊天会话');
      return;
    }
    const conv = conversations.find(c => c.id === currentConversationId);
    if (conv) {
      roleNameDisplay.textContent = conv.name || conv.note || '未命名';
      const maskId = conv.bindMaskId;
      if (maskId) {
        const masks = JSON.parse(localStorage.getItem('user_masks') || '[]');
        const mask = masks.find(m => m.id === maskId);
        currentMaskName.textContent = mask ? mask.name : '未选择';
      } else {
        currentMaskName.textContent = '未选择';
      }
      const bgKey = `chat_bg_${currentConversationId}`;
      const bgImage = localStorage.getItem(bgKey);
      bgPreviewText.textContent = bgImage ? '自定义背景' : '默认背景';
      const inviteStatus = localStorage.getItem(`invite_switch_${currentConversationId}`) === 'true';
      inviteSwitch.checked = inviteStatus;
    }
        // 加载自动发帖配置
    updateAutoPostUI(currentConversationId);
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    chatSettingsPage.classList.add('active');
  }

  function closeChatSettings() {
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    document.getElementById('chat-page')?.classList.add('active');
    if (currentConversationId) {
      openConversation(currentConversationId);
    } else {
      backToConversationList();
    }
  }

  function editCurrentRole() {
    if (!currentConversationId) return;
    const conv = conversations.find(c => c.id === currentConversationId);
    if (!conv) return;
    friendNameInput.value = conv.name || '';
    friendNoteInput.value = conv.note || '';
    friendPersonaInput.value = conv.persona || '';
    friendGreetingInput.value = conv.greeting || '';
    if (conv.avatar && conv.avatar.startsWith('data:image')) {
      friendAvatarImg.src = conv.avatar;
      friendAvatarImg.style.display = 'block';
      if (avatarPlaceholder) avatarPlaceholder.style.display = 'none';
    } else {
      friendAvatarImg.src = '';
      friendAvatarImg.style.display = 'none';
      if (avatarPlaceholder) avatarPlaceholder.style.display = 'flex';
    }
    window.editingFriendId = currentConversationId;
    window.friendPageReturnTo = 'chatSettings';
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    newFriendPage.classList.add('active');
  }

  function selectMask() {
    const masks = JSON.parse(localStorage.getItem('user_masks') || '[]');
    if (masks.length === 0) {
      Modal.alert('暂无面具，请先在“我”的面具中创建');
      return;
    }
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.gap = '8px';
    masks.forEach(mask => {
      const btn = document.createElement('button');
      btn.textContent = mask.name;
      btn.style.padding = '10px';
      btn.style.borderRadius = '30px';
      btn.style.border = 'none';
      btn.style.background = '#f0f0f0';
      btn.style.fontSize = '14px';
      btn.style.cursor = 'pointer';
      btn.onclick = () => {
        Modal.hide();
        const conv = conversations.find(c => c.id === currentConversationId);
        if (conv) {
          conv.bindMaskId = mask.id;
          saveConversations();
          currentMaskName.textContent = mask.name;
          Modal.alert('人设已绑定');
          renderMessages();
        }
      };
      container.appendChild(btn);
    });
    Modal.show({
      title: '选择一个人设',
      content: container,
      showConfirm: false,
      showCancel: true,
      cancelText: '取消'
    });
  }

  function changeChatBg() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const compressed = await window.fileToCompressedBase64(file, 800, 0.7);
      if (compressed) {
        const bgImage = compressed;
        const bgKey = `chat_bg_${currentConversationId}`;
        localStorage.setItem(bgKey, bgImage);
        chatMessages.style.backgroundImage = `url(${bgImage})`;
        chatMessages.style.backgroundSize = 'cover';
        chatMessages.style.backgroundPosition = 'center';
        bgPreviewText.textContent = '自定义背景';
        Modal.alert('背景已更换');
      }
    };
    input.click();
  }

  if (inviteSwitch) {
    inviteSwitch.addEventListener('change', (e) => {
      if (currentConversationId) {
        localStorage.setItem(`invite_switch_${currentConversationId}`, e.target.checked);
      }
    });
  }

  if (roleSettingItem) roleSettingItem.addEventListener('click', editCurrentRole);
  if (maskSettingItem) maskSettingItem.addEventListener('click', selectMask);
  if (bgSettingItem) bgSettingItem.addEventListener('click', changeChatBg);
  if (chatSettingsBack) chatSettingsBack.addEventListener('click', closeChatSettings);
  if (chatMenuBtn) chatMenuBtn.addEventListener('click', openChatSettings);

  // 加号面板和魔法按钮
  if (plusBtn) {
    plusBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      plusPanel.classList.toggle('show');
      if (plusPanel.classList.contains('show')) {
        const closePanel = (event) => {
          if (!plusPanel.contains(event.target) && event.target !== plusBtn) {
            plusPanel.classList.remove('show');
            document.removeEventListener('click', closePanel);
          }
        };
        setTimeout(() => document.addEventListener('click', closePanel), 0);
      }
    });
  }
  if (plusPanel) {
    const panelButtons = plusPanel.querySelectorAll('.panel-item');
    panelButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.dataset.action;
        if (action === 'emoji') {
          emojiPanel.classList.toggle('show');
        } else if (action === 'image') {
          handleImageUpload();
        } else if (action === 'hongbao') {
          Modal.alert('红包功能开发中');
        } else if (action === 'transfer') {
          Modal.alert('转账功能开发中');
        }
        plusPanel.classList.remove('show');
      });
    });
  }
  if (magicBtn) {
    magicBtn.addEventListener('click', () => {
      let lastUserMsg = null;
      for (let i = messages.length-1; i >= 0; i--) {
        if (messages[i].sender === 'user' && !messages[i].recalled) {
          lastUserMsg = messages[i];
          break;
        }
      }
      if (lastUserMsg) {
        const userText = lastUserMsg.text || (lastUserMsg.image ? '[图片]' : '');
        botReply(userText);
      } else {
        Modal.alert('没有可回复的消息');
      }
    });
  }
  // 原有事件绑定
  if (sendBtn) sendBtn.addEventListener('click', sendMessage);
  if (chatInput) {
    chatInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
    chatInput.addEventListener('input', adjustTextareaHeight);
  }
  if (backToListBtn) backToListBtn.addEventListener('click', backToConversationList);

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const tabId = btn.dataset.tab;
      if (tabId) switchTab(tabId);
    });
  });

  emojiPanel?.addEventListener('click', (e) => {
    const emojiEl = e.target.closest('.emoji');
    if (emojiEl) {
      insertEmoji(emojiEl.textContent);
      emojiPanel.classList.remove('show');
    }
  });

  initConversations();
  switchTab('wechat');

  window.app = window.app || {};
  window.app.switchTab = switchTab;
  window.app.openConversation = openConversation;

  window.app.clearChatHistory = function() {
    if (currentConversationId) {
      messages = [];
      saveCurrentMessages();
      renderMessages();
      const conv = conversations.find(c => c.id === currentConversationId);
      if (conv) {
        conv.lastMsg = '';
        conv.lastTime = '';
        saveConversations();
        renderConversationList();
      }
    } else {
      Modal.alert('请先打开一个聊天会话');
    }
  };
    // ========== 自动发朋友圈相关函数 ==========
  function getAutoPostConfig(convId) {
    const stored = localStorage.getItem(`auto_post_config_${convId}`);
    if (stored) return JSON.parse(stored);
    return { enabled: false, frequency: 30 };
  }

  function saveAutoPostConfig(convId, config) {
    localStorage.setItem(`auto_post_config_${convId}`, JSON.stringify(config));
  }

  function stopAutoPostTimer(convId) {
    if (window.autoPostTimers && window.autoPostTimers[convId]) {
      clearInterval(window.autoPostTimers[convId]);
      delete window.autoPostTimers[convId];
    }
  }

  function startAutoPostTimer(convId, frequencyMinutes) {
    stopAutoPostTimer(convId);
    if (!frequencyMinutes || frequencyMinutes <= 0) return;
    if (!window.autoPostTimers) window.autoPostTimers = {};
    const ms = frequencyMinutes * 60 * 1000;
    window.autoPostTimers[convId] = setInterval(() => {
      if (window.app && window.app.generateAutoMoment) {
        window.app.generateAutoMoment(convId);
      }
    }, ms);
  }

  function updateAutoPostUI(convId) {
    if (!autoPostSwitch || !autoPostFrequency || !autoPostFrequencyItem || !autoPostFreqDisplay) return;
    const config = getAutoPostConfig(convId);
    autoPostSwitch.checked = config.enabled;
    autoPostFrequency.value = config.frequency;
    autoPostFreqDisplay.textContent = config.enabled ? `每${config.frequency}分钟` : '关闭';
    autoPostFrequencyItem.style.display = config.enabled ? 'flex' : 'none';
  }

  // 绑定自动发帖开关事件
  if (autoPostSwitch) {
    autoPostSwitch.addEventListener('change', (e) => {
      if (!currentConversationId) return;
      const config = getAutoPostConfig(currentConversationId);
      config.enabled = e.target.checked;
      saveAutoPostConfig(currentConversationId, config);
      if (config.enabled) {
        startAutoPostTimer(currentConversationId, parseInt(autoPostFrequency.value));
      } else {
        stopAutoPostTimer(currentConversationId);
      }
      updateAutoPostUI(currentConversationId);
    });
  }

  if (autoPostFrequency) {
    autoPostFrequency.addEventListener('change', (e) => {
      if (!currentConversationId) return;
      const config = getAutoPostConfig(currentConversationId);
      const freq = parseInt(e.target.value);
      config.frequency = freq;
      saveAutoPostConfig(currentConversationId, config);
      if (config.enabled) {
        stopAutoPostTimer(currentConversationId);
        startAutoPostTimer(currentConversationId, freq);
        autoPostFreqDisplay.textContent = `每${freq}分钟`;
      }
    });
  }
})();