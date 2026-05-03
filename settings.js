(function() {
  const settingsPage = document.getElementById('settings-page');
  const dataManagerPage = document.getElementById('data-manager-page');
  const apiSettingsPage = document.getElementById('api-settings-page');
  const apiSettingsItem = document.getElementById('api-settings-item');
  const dataManagerItem = document.getElementById('data-manager-item');
  const dataManagerBack = document.getElementById('data-manager-back');
  const apiSettingsBack = document.getElementById('api-settings-back');
  const exportBtn = document.getElementById('export-data-btn');
  const importBtn = document.getElementById('import-data-btn');
  const importFileInput = document.getElementById('import-file-input');
  const clearAllBtn = document.getElementById('clear-all-data-btn');

  const apiKeyInput = document.getElementById('api-key');
  const apiBaseUrlInput = document.getElementById('api-base-url');
  const apiModelSelect = document.getElementById('api-model-select');
  const apiModelCustom = document.getElementById('api-model-custom');
  const apiFetchModelsBtn = document.getElementById('api-fetch-models');
  const apiTestBtn = document.getElementById('api-test-btn');
  const apiSaveBtn = document.getElementById('api-save-btn');
  const apiStatus = document.getElementById('api-status');
  const apiTemperature = document.getElementById('api-temperature');
  const tempValueSpan = document.getElementById('temp-value');

  const storageKeys = [
    'wechat_conversations',
    'moments_data',
    'moments_profile',
    'appSettings',
    'apiConfig'
  ];
  const MESSAGES_PREFIX = 'chat_messages_';

  function loadApiConfig() {
    const config = localStorage.getItem('apiConfig');
    if (config) {
      try {
        const parsed = JSON.parse(config);
        let apiKey = parsed.apiKey || '';
        if (parsed.apiKeyEncoded) {
          try { apiKey = atob(apiKey); } catch(e) {}
        }
        apiKeyInput.value = apiKey;
        apiBaseUrlInput.value = parsed.baseUrl || 'https://api.openai.com/v1';
        if (parsed.model) {
          const optionExists = Array.from(apiModelSelect.options).some(opt => opt.value === parsed.model);
          if (optionExists) {
            apiModelSelect.value = parsed.model;
            apiModelCustom.value = '';
          } else {
            apiModelSelect.value = '';
            apiModelCustom.value = parsed.model;
          }
        }
        const temp = parsed.temperature !== undefined ? parsed.temperature : 1.0;
        apiTemperature.value = temp;
        tempValueSpan.textContent = temp;
      } catch(e) {}
    } else {
      apiTemperature.value = 1.0;
      tempValueSpan.textContent = '1.0';
    }
  }

  function saveApiConfig() {
    const apiKey = apiKeyInput.value.trim();
    const baseUrl = apiBaseUrlInput.value.trim();
    let model = apiModelCustom.value.trim();
    if (!model && apiModelSelect.value) model = apiModelSelect.value;
    const temperature = parseFloat(apiTemperature.value);
    if (!apiKey || !baseUrl || !model) {
      apiStatus.textContent = '请填写完整信息（API Key、Base URL、模型）';
      return;
    }
    const config = {
      apiKey: btoa(apiKey),
      apiKeyEncoded: true,
      baseUrl: baseUrl,
      model: model,
      temperature: temperature
    };
    localStorage.setItem('apiConfig', JSON.stringify(config));
    apiStatus.textContent = '配置已保存';
    setTimeout(() => { apiStatus.textContent = ''; }, 2000);
  }

  async function fetchModels() {
    const apiKey = apiKeyInput.value.trim();
    const baseUrl = apiBaseUrlInput.value.trim();
    if (!apiKey || !baseUrl) {
      apiStatus.textContent = '请先填写 API Key 和 Base URL';
      return;
    }
    apiStatus.textContent = '获取模型中...';
    try {
      const response = await fetch(`${baseUrl}/models`, {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      if (response.ok) {
        const data = await response.json();
        let models = [];
        if (data.data && Array.isArray(data.data)) {
          models = data.data.map(m => m.id);
        } else if (data.models && Array.isArray(data.models)) {
          models = data.models.map(m => m.id);
        } else {
          throw new Error('无法解析模型列表');
        }
        apiModelSelect.innerHTML = '<option value="">选择模型</option>';
        models.forEach(modelId => {
          const option = document.createElement('option');
          option.value = modelId;
          option.textContent = modelId;
          apiModelSelect.appendChild(option);
        });
        apiStatus.textContent = `已获取 ${models.length} 个模型`;
      } else {
        const error = await response.text();
        apiStatus.textContent = `获取失败: ${response.status} - ${error.slice(0, 100)}`;
      }
    } catch (err) {
      apiStatus.textContent = `请求失败: ${err.message}`;
    }
    setTimeout(() => {
      if (apiStatus.textContent !== '配置已保存') setTimeout(() => { apiStatus.textContent = ''; }, 3000);
    }, 3000);
  }

  async function testApiConnection() {
    const apiKey = apiKeyInput.value.trim();
    const baseUrl = apiBaseUrlInput.value.trim();
    let model = apiModelCustom.value.trim();
    if (!model && apiModelSelect.value) model = apiModelSelect.value;
    const temperature = parseFloat(apiTemperature.value);
    if (!apiKey || !baseUrl || !model) {
      apiStatus.textContent = '请填写完整信息';
      return;
    }
    apiStatus.textContent = '测试中...';
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: model,
          messages: [{ role: 'user', content: 'Hi' }],
          max_tokens: 5,
          temperature: temperature
        })
      });
      if (response.ok) {
        const data = await response.json();
        apiStatus.textContent = data.choices && data.choices.length ? '连接成功！' : '响应异常，请检查配置';
      } else {
        const error = await response.text();
        apiStatus.textContent = `错误: ${response.status} - ${error.slice(0, 100)}`;
      }
    } catch (err) {
      apiStatus.textContent = `请求失败: ${err.message}`;
    }
    setTimeout(() => {
      if (apiStatus.textContent !== '配置已保存') setTimeout(() => { apiStatus.textContent = ''; }, 3000);
    }, 3000);
  }

  function showApiSettingsPage() {
    loadApiConfig();
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    apiSettingsPage.classList.add('active');
  }

  function hideApiSettingsPage() {
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    settingsPage.classList.add('active');
  }

  function getAllMessageKeys() {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(MESSAGES_PREFIX)) keys.push(key);
    }
    return keys;
  }

  function exportData() {
    const exportData = {};
    storageKeys.forEach(key => {
      const val = localStorage.getItem(key);
      if (val) exportData[key] = JSON.parse(val);
    });
    const messageKeys = getAllMessageKeys();
    exportData.messageKeys = messageKeys;
    messageKeys.forEach(key => {
      const val = localStorage.getItem(key);
      if (val) exportData[key] = JSON.parse(val);
    });
    const jsonStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonStr], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat_backup_${new Date().toISOString().slice(0,19)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    Modal.alert('数据导出成功');
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        storageKeys.forEach(key => localStorage.removeItem(key));
        getAllMessageKeys().forEach(key => localStorage.removeItem(key));
        for (const [key, value] of Object.entries(imported)) {
          if (key === 'messageKeys') continue;
          localStorage.setItem(key, JSON.stringify(value));
        }
        Modal.alert('数据导入成功，即将刷新页面');
        location.reload();
      } catch (err) {
        Modal.alert('导入失败，文件格式错误');
      }
    };
    reader.readAsText(file);
  }

  function clearAllData() {
    Modal.confirm('⚠️ 警告：此操作将清除所有聊天记录、朋友圈数据和个人设置，且不可恢复！确定吗？', () => {
      storageKeys.forEach(key => localStorage.removeItem(key));
      getAllMessageKeys().forEach(key => localStorage.removeItem(key));
      Modal.alert('所有数据已清除，即将刷新页面');
      location.reload();
    }, null, '警告');
  }

  function showDataManagerPage() {
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    dataManagerPage.classList.add('active');
  }

  function hideDataManagerPage() {
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    settingsPage.classList.add('active');
  }

  if (apiTemperature) {
    apiTemperature.addEventListener('input', (e) => {
      tempValueSpan.textContent = e.target.value;
    });
  }

  if (apiSettingsItem) apiSettingsItem.addEventListener('click', showApiSettingsPage);
  if (apiSettingsBack) apiSettingsBack.addEventListener('click', hideApiSettingsPage);
  if (apiSaveBtn) apiSaveBtn.addEventListener('click', saveApiConfig);
  if (apiTestBtn) apiTestBtn.addEventListener('click', testApiConnection);
  if (apiFetchModelsBtn) apiFetchModelsBtn.addEventListener('click', fetchModels);

  if (dataManagerItem) dataManagerItem.addEventListener('click', showDataManagerPage);
  if (dataManagerBack) dataManagerBack.addEventListener('click', hideDataManagerPage);
  if (exportBtn) exportBtn.addEventListener('click', exportData);
  if (importBtn) importBtn.addEventListener('click', () => importFileInput.click());
  if (importFileInput) {
    importFileInput.addEventListener('change', (e) => {
      if (e.target.files.length > 0) {
        importData(e.target.files[0]);
        importFileInput.value = '';
      }
    });
  }
  if (clearAllBtn) clearAllBtn.addEventListener('click', clearAllData);
})();