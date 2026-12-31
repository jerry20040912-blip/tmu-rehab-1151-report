(() => {
  const FAQ_ITEMS = [
    {
      cat: 'folder',
      warn: true,
      tag: '🛑 超級重要',
      q: '電腦裡面哪些資料夾「絕對不可以刪掉或改名」？裡面分別存什麼？',
      html: `整理電腦桌面時，下面這 <b>7 個位置</b>只要刪掉或改名，系統就會找不到資料：<ol>
        <li><b>桌面\\【個案系統】\\個案系統資料\\</b>：存全館每位長輩的個人資料（11 張評估表：基本資料、收案基準、ADL、體能、器材負重、每天訓練紀錄），以及「結案個案」、「已刪除個案」留底。<span style="color:#b91c1c;font-weight:700;">刪掉＝全部長輩電子病歷消失！</span></li>
        <li><b>桌面\\【個案系統】\\幸福學苑作業系統\\data\\</b>：存每日點名與請假紀錄、收費規則、每週固定班表、主責名單（<code>db.json</code>）、停課公告範本（<code>template_notice.docx</code>）、系統運作紀錄（<code>server.log</code>）與自動備份（<code>backups\\</code>）。<span style="color:#b91c1c;font-weight:700;">刪掉＝點名與帳務紀錄歸零！</span></li>
        <li><b>桌面\\【個案系統】\\幸福學苑作業系統\\（整個資料夾）</b>：整合系統的主程式引擎與 <code>匯出報表\\</code>，搬走或刪掉會讓「★自立賦能健康館整合系統」打不開。</li>
        <li><b>桌面\\TUG\\（及裡面每位長輩姓名的子資料夾）</b>：存所有長輩從初評到複評拍好的 TUG 走路影片，刪掉就無法播放雙影片對比。</li>
        <li><b>桌面\\【個案系統】底下的三個掃描夾（器材設定表\\、體能測試表\\、賦能活動實施紀錄表\\）</b>：存手寫表單拍照待入檔照片，以及核對後自動歸檔的「已入檔\\」歷史原圖。</li>
        <li><b>桌面\\★交接資料\\...\\每月使用次數〈收費統計表〉_含查詢.xlsx（及行愛記帳單夾）</b>：從右上角「⚙️ 進階 Excel 同步 ▾ → 將網站資料寫回主 Excel」及開立每月記帳單時指定讀寫的檔案，不可隨意改名。</li>
        <li><b>桌面\\自立賦能健康館\\公告\\ 與 桌面\\【個案系統】\\自立賦能健康館個案系統_整合版.html</b>：前者存印出的停課公告 Word 檔，後者是未來伺服器若壞掉時離線開啟個案資料的單機備援檔。</li>
      </ol>`
    },
    {
      cat: 'daily',
      tag: '🆕 新長輩報到',
      q: '有新長輩來了，按「＋ 新增個案」要怎麼做才不會漏填很多東西？',
      html: `<p>無論在「出席統計」、「個案與主責名單」或本頁左側按下 <b>「＋ 新增個案」</b>，都會打開<b>【一步到位建檔精靈】</b>（共 6 步）：</p>
      <ul>
        <li><b>第 1 步（基本資料＆算錢）</b>：選外部或行愛住民（選住民會跳出床號）、填姓名，民國生日（例 <code>34.5.12</code>）會自動算幾歲、身高體重會自動算 BMI。</li>
        <li><b>第 2～5 步</b>：依序點選每週固定來館時段、收案基準與 ADL 巴氏量表（有 ⚡ 全部滿分快捷鍵）、第一次體能測驗、器材負重與 P-Walk（打速度與時間自動換算公尺）。</li>
        <li><b>第 6 步（確認送出）</b>：按右下角綠色大按鈕一次同時建立「個案系統檔 ＋ 出席名單 ＋ 每週預設排班」！</li>
        <li><b>⚡ 忙線偷吃步</b>：如果只填好第 1 步的姓名與來源還沒空做測驗，隨時點下方<b>「⚡ 略過進階，直接確認建立」</b>就能直接先去點名，體能和器材以後再回來補。</li>
      </ul>`
    },
    {
      cat: 'daily',
      tag: '💾 存檔與改計費',
      q: '打字改完表單怎麼找不到「存檔」按鈕？想直接改床號或計費怎麼辦？',
      html: `<ul>
        <li><b>完全不用找存檔鍵</b>：每填完一格、點完一個勾選框，系統都會<b>自動即時存檔</b>，上方會看到「已儲存 HH:MM」；寫錯字點右上方<b>「↶ 復原」</b>可退回最多 50 步。</li>
        <li><b>直接修改計費金額／床號／主責</b>：點右上方<b>「💳 改計費/床號」</b>就會直接彈出學員計費與床號視窗；點<b>「📊 出席收費」</b>可直接查看歷次點名與金額明細。</li>
      </ul>`
    },
    {
      cat: 'daily',
      tag: '🗑️ 結案與誤刪救回',
      q: '「結案／停服」一定要寫原因嗎？誤刪或結案後怎麼恢復服務？',
      html: `<ul>
        <li><b>暫停／停服／結案（原因為選填）</b>：點個案右上方<b>「結案／停服」</b>選擇狀態，<b>原因可留白直接按確認</b>（實體檔案會收到左側「📁 結案專區」保存），日後回來只要按<b>「▶️ 恢復服務」</b>就能復原。</li>
        <li><b>不小心按到「🗑️ 刪除」</b>：放心！資料不會真的被砍掉，會先移入左下角<b>「🗑️ 刪除留底」</b>（或在「👥 個案與主責名單」最下方留底區）按<b>「↩️ 還原」</b>即可救回！</li>
        <li><b>出席名單重大誤改回溯</b>：可從 <code>桌面\\【個案系統】\\幸福學苑作業系統\\data\\backups\\</code> 複製出事前的 <code>db_YYYYMMDD_*.json</code> 覆蓋回 <code>data\\db.json</code>。</li>
      </ul>`
    },
    {
      cat: 'fix',
      tag: '📊 Excel 同步失敗',
      q: '點右上角「⚙️ 進階 Excel 同步 ▾ → 將網站資料寫回主 Excel」跳紅字怎麼辦？',
      html: `<p><b>99% 的原因只有一個：</b>電腦下方工具列還開著《每月使用次數〈收費統計表〉_含查詢.xlsx》沒關！</p>
      <p>Windows 只要看到 Excel 正在開啟，就會鎖住檔案。先把 Excel 存檔完全關閉再按寫回就立刻成功！（每次同步前系統都會自動建立備份，不用怕寫壞）</p>`
    },
    {
      cat: 'fix',
      tag: '🔴 後台斷線／紅字',
      q: '主畫面上方出現「🔴 後台已斷線」或左下角紅字「儲存失敗」怎麼辦？',
      html: `<ul>
        <li><b>整合系統模式（localhost:8765）</b>：先檢查 Windows 右下角工作列系統列有沒有綠底白字<b>「自」</b>小圖示；若沒有代表背景服務已關閉，請到 <code>桌面\\【個案系統】</code> 重新雙擊<b>「★自立賦能健康館整合系統」</b>叫醒，再按 <b>F5</b> 重新整理即可。</li>
        <li><b>單獨離線開 HTML 檔模式</b>：瀏覽器更新或重開機後會忘記資料夾權限，點左側下方<b>「⚙️ 資料夾・同步・匯出入工具 → 選擇」</b>重新指定 <code>桌面\\【個案系統】\\個案系統資料</code> 並點「允許編輯」。</li>
      </ul>`
    },
    {
      cat: 'vid',
      tag: '🎬 圖卡、影片與 LINE 傳送',
      q: '怎麼在「🌟 體能進步成果」一鍵傳圖卡／影片給家屬（LINE）？影片沒自動改檔名怎麼辦？',
      html: `<ul>
        <li><b>💬 傳進步圖卡到 LINE</b>：點擊會自動匯出 PNG 圖卡、複製圖片到剪貼簿並切到電腦版 LINE 搜尋該個案，聊天室按 <b>Ctrl + V</b> 即可貼上；只想存圖請點「💾 僅下載圖卡」。</li>
        <li><b>🎬 製作＆傳送對比影片</b>：先打開設定確認起跑點與加速倍率，再決定下載或傳 LINE；全部影片切換鈕收在下方<b>「▸ 快速切換全部影片」</b>，點開即可指定放左或放右。</li>
        <li><b>✨ 賦能成長回顧</b>：全螢幕輪播入館至今紀錄，最後一頁同樣支援一鍵複製回顧圖卡傳到 LINE。</li>
        <li><b>TUG 自動改檔名</b>：影片放進 <code>桌面\\TUG\\</code> 或長輩同名子資料夾後會自動辨識並改名，也可在左下角按 🔄 <b>重新掃描</b>。</li>
      </ul>`
    },
    {
      cat: 'vid',
      tag: '📈 體能與評價',
      q: '評價表跟趨勢圖需要自己手填或畫圖嗎？為什麼第 1 次會取較差？',
      html: `<p>不需要手填！「評價表（自動帶入）」與「🌟 體能進步成果」會直接從「體能測試表」和「ADL・IADL」自動算數值與畫折線圖；側欄若出現橘黃色<b>「TUG 變慢 +X秒」</b>代表最新測驗比初次慢，提醒團隊特別留意。</p>
      <p>依循「評價表規則（初測取較差／複測取較佳）」，同天測 2 回時初評自動取較差當基準、第 2 次起取較佳；也可在進步頁工具列下拉隨時切換成「每次最佳成績」。</p>`
    },
    {
      cat: 'vid',
      warn: true,
      tag: '📷 AI 掃描與隱私',
      q: '紙本拍照怎麼掃描入檔？哪些資料「不要」直接丟給雲端 AI？',
      html: `<ul>
        <li><b>三資料夾自動改檔名與監看</b>：把照片或 PDF 放進 <code>桌面\\【個案系統】</code> 底下的 <code>體能測試表\\</code>、<code>器材設定表\\</code> 或 <code>賦能活動實施紀錄表\\</code>，系統會自動改名為標準格式並於「📷 紙本表單辨識入檔中心 → 三資料夾自動監看」採左圖右表核對，完成後原圖自動收進「<code>已入檔\\</code>」。</li>
        <li><b>個案表單掃描（步驟 1 → 步驟 2）</b>：若有設定免費 Gemini 金鑰，也可上傳初評／ADL／IADL／事件照片後按「步驟 1：開始 AI 智慧辨識」→「步驟 2：核對無誤後寫入系統」。</li>
        <li><b>🛑 雲端 AI 隱私紅線</b>：體能測試表、器材設定表、賦能活動實施紀錄表<b>可以保留長輩姓名</b>方便配對歸檔；但含有<b>身分證字號、聯絡電話、住家地址或詳細病歷</b>的敏感資料，若未經醫院資安審查與個案／家屬書面同意，請務必先遮蔽再掃，或改採左圖右表手動建檔！</li>
      </ul>`
    },
    {
      cat: 'fix',
      tag: '🧯 系統打不開',
      q: '雙擊桌面捷徑沒反應，或網頁出現「無法連上網站 localhost:8765」怎麼救？',
      html: `<ol>
        <li>先查看 Windows 右下角工作列系統列（或點 <code>^</code>）有無綠底白字<b>「自」</b>小圖示，點右鍵可看日誌（<code>data\\server.log</code>）、重啟工作引擎或安全關閉。</li>
        <li>若背景卡住，按 <b>Ctrl + Shift + Esc</b> 打開「工作管理員」結束殘留的 <code>Windows PowerShell</code> 工作，回桌面「【個案系統】」重擊<b>「★自立賦能健康館整合系統」</b>。</li>
        <li><b>最壞情況零鎖死保底</b>：仍可直接開《每月使用次數〈收費統計表〉_含查詢.xlsx》照常計費，或單獨點開「<code>自立賦能健康館個案系統_整合版.html</code>」離線瀏覽與編輯個案！</li>
      </ol>`
    },
    {
      cat: 'ps',
      tag: '💻 PowerShell',
      q: '怎麼打開 PowerShell 查看系統狀態、重開引擎、跑測試，或一鍵複製備份？',
      html: `<p>打開 <code>桌面\\【個案系統】\\幸福學苑作業系統</code> 資料夾 → 點上方路徑白條 → 輸入 <code>powershell</code> 按 Enter 即可開啟終端機。常用指令（點右側直接複製）：</p>
      <div><b>1. 檢查 Port 8765 系統引擎有無活著：</b></div>
      <div class="faq-cmd"><span>Invoke-RestMethod http://localhost:8765/api/health</span><button type="button" class="faq-copy">📋 複製</button></div>
      <div><b>2. 關掉背景卡住的舊 PowerShell 引擎：</b></div>
      <div class="faq-cmd"><span>Get-Process powershell | Where-Object { $_.Id -ne $PID } | Stop-Process -Force</span><button type="button" class="faq-copy">📋 複製</button></div>
      <div><b>3. 手動顯示視窗啟動並看錯誤訊息：</b></div>
      <div class="faq-cmd"><span>powershell -NoProfile -ExecutionPolicy Bypass -File "server.ps1" -Port 8765 -OpenBrowser</span><button type="button" class="faq-copy">📋 複製</button></div>
      <div><b>4. 執行系統全流程自動化體檢腳本：</b></div>
      <div class="faq-cmd"><span>powershell -STA -NoProfile -ExecutionPolicy Bypass -File "tests\\e2e_verify.ps1"</span><button type="button" class="faq-copy">📋 複製</button></div>
      <div><b>5. 一鍵幫整個【個案系統】複製日期備份到桌面：</b></div>
      <div class="faq-cmd"><span>Copy-Item "$env:USERPROFILE\\Desktop\\【個案系統】" "$env:USERPROFILE\\Desktop\\個案系統備份_$(Get-Date -Format yyyyMMdd)" -Recurse</span><button type="button" class="faq-copy">📋 複製</button></div>`
    },
    {
      cat: 'ps',
      tag: '🤖 agy CLI ＆ 換電腦',
      q: '怎麼在終端機用 agy 幫忙改系統？或換一台電腦／出門在外怎麼用 Antigravity？',
      html: `<ul>
        <li><b>常用 agy 指令</b>：打 <code>agy</code> 開新對話；<code>agy -c</code> 接續上次對話；<code>agy -r &lt;ID&gt;</code> 恢復指定對話；<code>agy --effort high</code> 調高思考深度；對話裡可用 <code>/plan</code>（先規劃）、<code>/compact</code>（濃縮省空間）、<code>/learn</code>（記住規範）、<code>/goal</code>（長任務）。</li>
        <li><b>在另一台 Windows 電腦安裝 agy</b>（打開新電腦的 PowerShell 貼上執行，再重開視窗打 <code>agy</code> 登入 Google 帳號）：
          <div class="faq-cmd"><span>irm https://antigravity.google/cli/install.ps1 | iex</span><button type="button" class="faq-copy">📋 複製</button></div>
        </li>
        <li><b>安裝桌面視窗版 App / IDE（Windows / Mac / Linux）</b>：至 <a href="https://antigravity.google" target="_blank" style="color:#0f766e;font-weight:700;">https://antigravity.google</a> 下載官方安裝檔並登入同一 Google 帳號。</li>
        <li><b>用手機／外地筆電遙控這台電腦（Remote Control）</b>：在這台電腦終端機執行下方指令後，到 antigravity.google 登入即可遠端操控：
          <div class="faq-cmd"><span>agy remote-control start</span><button type="button" class="faq-copy">📋 複製</button></div>
        </li>
      </ul>`
    }
  ];

  let faqCat = 'all';
  function renderFaqList() {
    const list = document.getElementById('faqList');
    if (!list) return;
    const q = (document.getElementById('faqSearch')?.value || '').trim().toLowerCase();
    const matched = FAQ_ITEMS.filter((it) => {
      if (faqCat !== 'all' && it.cat !== faqCat) return false;
      if (!q) return true;
      return (it.q + ' ' + it.tag + ' ' + it.html.replace(/<[^>]+>/g, ' ')).toLowerCase().includes(q);
    });
    if (!matched.length) {
      list.innerHTML = '<div style="padding:28px;text-align:center;color:var(--muted);">找不到符合關鍵字的問題，試試改搜「資料夾」、「Excel」、「影片」或點上方「全部問題」。</div>';
      return;
    }
    list.innerHTML = matched.map((it, idx) => `
      <details class="faq-item${it.warn ? ' warn' : ''}" ${(q || idx === 0) ? 'open' : ''}>
        <summary><span><span class="faq-tag">${it.tag}</span>${it.q}</span></summary>
        <div class="faq-ans">${it.html}</div>
      </details>`).join('');
  }

  function openGuessFaqModal() {
    const m = document.getElementById('guessFaqModal');
    if (!m) return;
    renderFaqList();
    m.classList.add('show');
    setTimeout(() => document.getElementById('faqSearch')?.focus(), 50);
  }

  document.getElementById('btnGuessFaq')?.addEventListener('click', openGuessFaqModal);
  document.getElementById('btnCloseFaq')?.addEventListener('click', () => document.getElementById('guessFaqModal')?.classList.remove('show'));
  document.getElementById('guessFaqModal')?.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'guessFaqModal') e.target.classList.remove('show');
    const copyBtn = e.target.closest('.faq-copy');
    if (copyBtn) {
      const txt = copyBtn.previousElementSibling?.textContent || '';
      if (txt && navigator.clipboard) {
        navigator.clipboard.writeText(txt).then(() => {
          copyBtn.textContent = '✅ 已複製';
          setTimeout(() => { copyBtn.textContent = '📋 複製'; }, 1500);
        }).catch(() => {});
      }
      return;
    }
    const pill = e.target.closest('[data-faq-cat]');
    if (pill) {
      faqCat = pill.dataset.faqCat;
      document.querySelectorAll('#faqCats .faq-cat-pill').forEach((p) => p.classList.toggle('on', p === pill));
      renderFaqList();
    }
  });
  document.getElementById('faqSearch')?.addEventListener('input', renderFaqList);
  document.getElementById('pane')?.addEventListener('click', (e) => {
    if (e.target.closest('#btnWelcomeFaq')) openGuessFaqModal();
    if (e.target.closest('#btnWelcomeManual')) {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'open-manual' }, '*');
      } else {
        window.open('./manual.html', '_blank', 'noopener');
      }
    }
  });
})();
