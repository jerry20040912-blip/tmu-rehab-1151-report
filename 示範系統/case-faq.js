(() => {
  'use strict';

  const FAQ_ITEMS = [
    {
      cat: 'folder',
      warn: true,
      tag: '🛑 超級重要',
      q: '電腦裡面哪些資料夾「絕對不可以刪掉或改名」？裡面分別存什麼？',
      html: `整理電腦桌面時，下面這 <b>7 個位置</b>只要刪掉、剪下搬家或改名，系統就會找不到資料：<ol>
        <li><b>桌面\\【個案系統】\\個案系統資料\\</b>：存全館每位長輩的個人資料（11 張評估表：基本資料、ADL 巴氏量表、體能測試、器材負重、每天訓練紀錄），以及「結案個案」、「已刪除個案」留底。<span style="color:#b91c1c;font-weight:700;">刪掉＝全部長輩電子病歷消失！</span></li>
        <li><b>桌面\\【個案系統】\\幸福學苑作業系統\\data\\</b>：存每日點名紀錄、收費方式、每週固定班表、主責名單（<code>db.json</code>）、行政掃描明細（<code>admin_scans.json</code>）、停課公告範本（<code>template_notice.docx</code>）與自動備份（<code>backups\\</code>）。<span style="color:#b91c1c;font-weight:700;">刪掉＝點名與帳務紀錄歸零！</span></li>
        <li><b>桌面\\【個案系統】\\幸福學苑作業系統\\（整個資料夾）</b>：整合系統的主程式引擎與 <code>匯出報表\\</code>，搬走或刪掉會讓桌面綠色星星捷徑「★自立賦能健康館整合系統」整個打不開。</li>
        <li><b>桌面\\TUG\\（及裡面每位長輩姓名的子資料夾）</b>：存所有長輩從初評到複評拍好的 TUG 走路影片，刪掉就無法播放雙影片對比。</li>
        <li><b>桌面\\【個案系統】底下的三個掃描夾（器材設定表\\、體能測試表\\、賦能活動實施紀錄表\\）</b>：存手寫表單拍照待入檔照片，以及核對後自動歸檔的「已入檔\\」歷史原圖。</li>
        <li><b>桌面\\★交接資料\\...\\每月使用次數〈收費統計表〉_含查詢.xlsx（及行愛記帳單夾）</b>：網頁按「📤 同步寫回主 Excel」及開立每月記帳單時指定讀寫的檔案，不可隨意改名。</li>
        <li><b>桌面\\自立賦能健康館\\公告\\ 與 桌面\\【個案系統】\\自立賦能健康館個案系統_整合版.html</b>：前者存印出的停課公告 Word 檔，後者是未來伺服器若壞掉時離線開啟個案資料的單機備援檔。</li>
      </ol>`
    },
    {
      cat: 'daily',
      tag: '🆕 新長輩報到',
      q: '有新長輩來了，按「＋ 新增個案」要怎麼做才不會漏填很多東西？',
      html: `<p>無論在「📝 出席統計系統」、「👥 個案與主責名單」或「📁 個案系統」按下 <b>「＋ 新增個案」</b>，都會打開<b>【一步到位建檔精靈】</b>（共 6 步）：</p>
      <ul>
        <li><b>第 1 步（基本資料＆算錢）</b>：選外部或行愛住民（選住民會跳出床號）、填姓名，民國生日（例 <code>34.5.12</code>）會自動算幾歲、身高體重會自動算 BMI。</li>
        <li><b>第 2～5 步</b>：依序點選每週固定來館時段、收案基準與 ADL 巴氏量表（有 ⚡ 全部滿分快捷鍵）、第一次體能測驗、器材負重與 P-Walk（打速度與時間自動換算公尺）。</li>
        <li><b>第 6 步（確認送出）</b>：按右下角綠色大按鈕一次同時建立「個案系統檔 ＋ 出席名單 ＋ 每週預設排班」！</li>
        <li><b>⚡ 忙線偷吃步</b>：如果只填好第 1 步的姓名與來源還沒空做測驗，隨時點下方<b>「⚡ 略過進階，直接確認建立」</b>就能直接先去點名，體能和器材以後再回來補。</li>
      </ul>`
    },
    {
      cat: 'daily',
      tag: '📝 每日點名',
      q: '每天早上或下午點名怎麼點？如果有人臨時補課、請假或固定班表要改怎麼辦？',
      html: `<ul>
        <li><b>每日快速點名</b>：進「📝 出席統計系統」選好日期與上午／下午時段，預設名單會自己跑出來，點一下切換「出席／遲到／早退／調課／補課／未到」就自動存好。</li>
        <li><b>臨時來上課或補課</b>：點清單下方「臨時加選學員」中的姓名即可加進這場。</li>
        <li><b>修改每週固定班表</b>：點右上角<b>「🗓️ 管理每週預設排班」</b>勾選星期一～六上午／下午常來長輩，存檔後以後每週點名都會自動帶出。</li>
      </ul>`
    },
    {
      cat: 'daily',
      tag: '💾 存檔與復原',
      q: '個案系統打字改完表單，怎麼找不到「存檔」按鈕？寫錯字可以復原嗎？',
      html: `<ul>
        <li><b>完全不用找存檔鍵</b>：每填完一格、點完一個勾選框，系統都會<b>自動即時存檔</b>，上方會看到「已儲存 HH:MM」。</li>
        <li><b>打錯字想反悔</b>：點個案系統右上角<b>「↶ 復原」</b>按鈕，就能一步步退回剛才的內容（最多可復原 50 步）。</li>
      </ul>`
    },
    {
      cat: 'daily',
      tag: '🗑️ 誤刪救回',
      q: '不小心按到「刪除」某位長輩，或是設成「結案／暫停服務」後要怎麼救回來？',
      html: `<ul>
        <li><b>暫時停課／請長假／畢業結案</b>：千萬別直接刪除！請到「👥 個案與主責名單」點該位學員的<b>「服務狀態」</b>，或於個案系統右上方按<b>「結案／停服」</b>選擇原因（實體檔自動搬進「結案個案」夾），日後回來隨時可一鍵恢復服務。</li>
        <li><b>不小心按到「🗑️ 刪除」</b>：放心！資料不會消失！到「👥 個案與主責名單」最下方打開<b>「🗑️ 已刪除個案留底區」</b>按「↩️ 還原」（個案系統誤刪則點左側下方「🗑️ 刪除」按鈕還原）。</li>
        <li><b>重大誤改想回溯整份資料庫</b>：可從 <code>桌面\\【個案系統】\\幸福學苑作業系統\\data\\backups\\</code> 複製出事前的 <code>db_YYYYMMDD_*.json</code> 覆蓋回 <code>data\\db.json</code>。</li>
      </ul>`
    },
    {
      cat: 'fix',
      tag: '📊 Excel 同步失敗',
      q: '按右上角「📤 同步寫回主 Excel」跳出紅字寫不進去怎麼辦？',
      html: `<p><b>99% 的原因只有一個：</b>電腦下方工具列還開著《每月使用次數〈收費統計表〉_含查詢.xlsx》沒關！</p>
      <p>Windows 只要看到某個 Excel 檔正在被開啟，就會鎖住不讓網頁寫入。只要<b>先把 Microsoft Excel 存檔完全關閉</b>，再回到網頁點一次「📤 同步寫回主 Excel」就立刻成功！（每次同步前系統都會先備份，不用怕寫壞）</p>`
    },
    {
      cat: 'fix',
      tag: '🔴 紅字權限',
      q: '個案系統左下角出現紅字「儲存失敗（請重新選擇資料夾）」怎麼辦？',
      html: `<ul>
        <li><b>如果你是用「整合系統」（網址是 localhost:8765）</b>：代表背景伺服器暫時沒連上或需要重整，先按瀏覽器左上角<b>重新整理（F5）</b>確認連線；如果還是沒恢復，請看「系統打不開」那一題重開背景引擎。</li>
        <li><b>如果你是單獨直接點開桌面上的 HTML 檔</b>：瀏覽器更新或重開機後會忘記編輯權限，點左側下方<b>「⚙️ 資料夾・同步・匯出入工具 → 選擇」</b>重新指定 <code>桌面\\【個案系統】\\個案系統資料</code> 並點「允許編輯」即可。</li>
      </ul>`
    },
    {
      cat: 'vid',
      tag: '🎬 TUG 影片與自動改檔名',
      q: 'TUG 走路影片丟進電腦要自己改檔名嗎？為什麼有時在「🌟 體能進步成果」看不到？',
      html: `<p><b>✨ 系統會自動幫你改檔名＋分類歸檔！</b>只要整合系統（Port 8765）啟動著，你不用自己手動改檔名：</p>
      <ol>
        <li><b>自動改檔名與歸檔規則</b>：把拍好的 TUG 影片（支援 <code>.mp4 / .mov / .m4v / .webm / .mkv / .avi</code>）放進 <code>桌面\\TUG\\</code> 或長輩子資料夾後，系統會自動辨識影片畫面姓名／小白板與日期，整理並重新命名為：<br><code>TUG\\&lt;姓名&gt;\\YYYYMMDD_&lt;姓名&gt;TUG_&lt;n&gt;.&lt;ext&gt;</code>（例如 <code>20261222_王○○TUG_1.mp4</code>）。</li>
        <li><b>如果一直沒出現在畫面上怎麼辦？</b>請確認：<br>• <code>桌面\\TUG\\</code> 裡的長輩子資料夾名稱必須跟系統裡的<b>長輩姓名「一字不差」</b>；<br>• 若影片畫面沒有清楚拍到名字，可直接放進對應姓名的子資料夾，再到「📁 個案系統」左下角「⚙️ 工具」按 🔄 <b>重新掃描</b>即可！</li>
      </ol>`
    },
    {
      cat: 'vid',
      tag: '📈 體能與明細／公告',
      q: '評價表、個人每月明細跟停課公告怎麼用？還需要自己算或排版嗎？',
      html: `<ul>
        <li><b>評價表＆進步趨勢圖</b>：全自動帶入！第 1 次初評雙趟依 Polaris 規則取較差、第 2 次起取較佳，系統自己算好並畫折線圖。</li>
        <li><b>🧾 個人每月使用明細</b>：勾選學員後右邊直接排好 A4 對帳明細表，可整批列印或匯出。</li>
        <li><b>🖨️ 停課公告印製</b>：挑國定假日或停課區間，會自動套用館內 <code>template_notice.docx</code> 範本產出排版好之 Word 公告。</li>
      </ul>`
    },
    {
      cat: 'vid',
      warn: true,
      tag: '📷 自動改檔名與隱私',
      q: '紙本拍照丟進資料夾會自動改檔名嗎？哪些東西「不要」丟給雲端 AI？',
      html: `<ul>
        <li><b>✨ 放進三個掃描資料夾就會「自動改檔名」</b>：把拍照或掃描後的表單（支援 JPG/PNG/PDF）放進 <code>桌面\\【個案系統】</code> 底下的 <code>體能測試表\\</code>、<code>器材設定表\\</code> 或 <code>賦能活動實施紀錄表\\</code>，只要整合系統啟動著，系統就會自動辨識表單姓名與日期並重新命名為標準格式：<br><code>YYYYMMDD_&lt;姓名&gt;_體能測試表.&lt;ext&gt;</code> ／ <code>YYYYMMDD_&lt;姓名&gt;_器材設定表.&lt;ext&gt;</code> ／ <code>YYYYMMDD_&lt;姓名&gt;_賦能活動實施紀錄表.&lt;ext&gt;</code>。</li>
        <li><b>三資料夾自動監看入檔</b>：系統每 5 秒會偵測新檔案跳出提醒，進到「📷 紙本表單辨識入檔 → 三資料夾自動監看」即可採「左圖右表」核對寫入個案資料，完成後原圖會自動移進「<code>已入檔\\</code>」資料夾收好！</li>
        <li><b>🛑 雲端 AI 隱私紅線</b>：有拍到<b>長輩真實姓名、身分證字號、地址電話、病歷</b>的照片，若未經醫院資安審查與個案／家屬書面同意，<b>請勿丟入雲端 AI 辨識</b>！只有發票收據、廠商報價單、長照 120 積分證書、員工請假單等無病患個資的行政單據可直接用 AI 掃描建帳。</li>
      </ul>`
    },
    {
      cat: 'fix',
      tag: '🧯 系統打不開',
      q: '雙擊桌面捷徑沒反應，或網頁出現「無法連上網站 localhost:8765」怎麼救？',
      html: `<ol>
        <li>按鍵盤 <b>Ctrl + Shift + Esc</b> 打開「工作管理員」，找到正在背景執行的 <code>PowerShell</code>（Windows PowerShell）按「結束工作」。</li>
        <li>回到桌面「【個案系統】」重新雙擊 <b>「★自立賦能健康館整合系統」</b> 即可正常開啟。</li>
        <li>如果想看看為什麼啟動失敗，可雙擊 <code>幸福學苑作業系統\\★啟動幸福學苑作業系統.bat</code> 看視窗裡的紅字錯誤訊息。</li>
        <li><b>最壞情況零鎖死保底</b>：就算未來整套網頁打不開，仍可直接打開《每月使用次數〈收費統計表〉_含查詢.xlsx》照常點名算錢，或單獨點開桌面「<code>自立賦能健康館個案系統_整合版.html</code>」離線檢視所有個案資料！</li>
      </ol>`
    },
    {
      cat: 'ps',
      tag: '💻 PowerShell',
      q: '怎麼打開 PowerShell 查看系統狀態、重開引擎，或一鍵複製備份？',
      html: `<p>打開 <code>桌面\\【個案系統】\\幸福學苑作業系統</code> 資料夾 → 點上方路徑白條 → 輸入 <code>powershell</code> 按 Enter 即可開啟終端機。常用指令（點右側直接複製）：</p>
      <div><b>1. 檢查 Port 8765 系統引擎有無活著：</b></div>
      <div class="gfaq-cmd"><span>Invoke-RestMethod http://localhost:8765/api/health</span><button type="button" class="gfaq-copy">📋 複製</button></div>
      <div><b>2. 關掉背景卡住的舊 PowerShell 引擎：</b></div>
      <div class="gfaq-cmd"><span>Get-Process powershell | Where-Object { $_.Id -ne $PID } | Stop-Process -Force</span><button type="button" class="gfaq-copy">📋 複製</button></div>
      <div><b>3. 手動顯示視窗啟動並看錯誤訊息（加 Bypass 解決停用指令碼紅字）：</b></div>
      <div class="gfaq-cmd"><span>powershell -NoProfile -ExecutionPolicy Bypass -File "server.ps1" -Port 8765 -OpenBrowser</span><button type="button" class="gfaq-copy">📋 複製</button></div>
      <div><b>4. 一鍵幫整個【個案系統】複製日期備份到桌面：</b></div>
      <div class="gfaq-cmd"><span>Copy-Item "$env:USERPROFILE\\Desktop\\【個案系統】" "$env:USERPROFILE\\Desktop\\個案系統備份_$(Get-Date -Format yyyyMMdd)" -Recurse</span><button type="button" class="gfaq-copy">📋 複製</button></div>`
    },
    {
      cat: 'ps',
      tag: '🤖 agy CLI ＆ 換電腦',
      q: '怎麼在終端機用 agy 幫忙改系統？或換一台電腦／出門在外怎麼用 Antigravity？',
      html: `<ul>
        <li><b>常用 agy 指令</b>：打 <code>agy</code> 開新對話；<code>agy -c</code> 接續上次對話；<code>agy -r &lt;ID&gt;</code> 恢復指定對話；<code>agy --effort high</code> 調高思考深度；對話裡可用 <code>/plan</code>（先規劃）、<code>/compact</code>（濃縮省空間）、<code>/learn</code>（記住規範）、<code>/goal</code>（長任務）。</li>
        <li><b>在另一台 Windows 電腦安裝 agy</b>（打開新電腦的 PowerShell 貼上執行，再重開視窗打 <code>agy</code> 登入 Google 帳號）：
          <div class="gfaq-cmd"><span>irm https://antigravity.google/cli/install.ps1 | iex</span><button type="button" class="gfaq-copy">📋 複製</button></div>
        </li>
        <li><b>安裝桌面視窗版 App / IDE（Windows / Mac / Linux）</b>：至 <a href="https://antigravity.google" target="_blank" style="color:#0f766e;font-weight:700;">https://antigravity.google</a> 下載官方安裝檔並登入同一 Google 帳號。</li>
        <li><b>用手機／外地筆電遙控這台電腦（Remote Control）</b>：在這台電腦終端機執行下方指令後，到 antigravity.google 登入即可遠端操控：
          <div class="gfaq-cmd"><span>agy remote-control start</span><button type="button" class="gfaq-copy">📋 複製</button></div>
        </li>
      </ul>`
    },
    {
      cat: 'ps',
      tag: '🧰 日常 PowerShell',
      q: '無關這個系統，還有哪些日常整理檔案超實用的 PowerShell 招式？',
      html: `<ul>
        <li><b>安全預覽批次改檔名</b>（加上 <code>-WhatIf</code> 先試跑看結果，確定把 <code>-WhatIf</code> 刪掉就會正式改）：
          <div class="gfaq-cmd"><span>Get-ChildItem *.jpg | Rename-Item -NewName { $_.Name -replace "IMG_", "活動_" } -WhatIf</span><button type="button" class="gfaq-copy">📋 複製</button></div>
        </li>
        <li><b>搜尋資料夾裡哪個檔案寫了特定關鍵字</b>：
          <div class="gfaq-cmd"><span>Select-String -Path "*.txt","*.csv","*.md" -Pattern "關鍵字"</span><button type="button" class="gfaq-copy">📋 複製</button></div>
        </li>
        <li><b>抓出硬碟裡佔空間最大的前 10 個肥大檔案</b>：
          <div class="gfaq-cmd"><span>Get-ChildItem -Recurse -File | Sort-Object Length -Descending | Select-Object -First 10 Name, @{N="MB";E={[math]::Round($_.Length/1MB,1)}}, DirectoryName</span><button type="button" class="gfaq-copy">📋 複製</button></div>
        </li>
        <li><b>把資料夾檔案清冊一秒存成 Excel CSV 表格（或用 Set-Clipboard 送剪貼簿）</b>：
          <div class="gfaq-cmd"><span>Get-ChildItem -Recurse -File | Select-Object Name, LastWriteTime, Length | Export-Csv "檔案清單.csv" -NoTypeInformation -Encoding UTF8</span><button type="button" class="gfaq-copy">📋 複製</button></div>
        </li>
        <li><b>比對兩份檔案是不是 100% 一模一樣（SHA256 驗證）</b>：
          <div class="gfaq-cmd"><span>Get-FileHash "檔案A.docx", "檔案B.docx"</span><button type="button" class="gfaq-copy">📋 複製</button></div>
        </li>
      </ul>`
    }
  ];

  function injectStyles() {
    if (document.getElementById('gfaq-styles')) return;
    const st = document.createElement('style');
    st.id = 'gfaq-styles';
    st.textContent = `
.gfaq-wrap{max-width:1080px;margin:0 auto;display:flex;flex-direction:column;gap:14px}
.gfaq-hero{background:linear-gradient(135deg,#0f766e 0%,#115e59 100%);color:#fff;border-radius:14px;padding:18px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;box-shadow:0 4px 16px rgba(15,118,110,.16)}
.gfaq-hero h2{margin:0 0 4px;font-size:21px;font-weight:800}
.gfaq-hero p{margin:0;font-size:13.5px;opacity:.92}
.gfaq-toolbar{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.gfaq-search{width:100%;padding:9px 14px;border:1px solid #cbd5e1;border-radius:9px;font-size:14.5px;font-family:inherit;background:#f8fafc}
.gfaq-search:focus{outline:none;border-color:#0f766e;background:#fff;box-shadow:0 0 0 3px rgba(15,118,110,.14)}
.gfaq-cats{display:flex;gap:7px;flex-wrap:wrap}
.gfaq-cat-pill{border:1px solid #cbd5e1;background:#fff;color:#475569;border-radius:999px;padding:5px 13px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;transition:.15s}
.gfaq-cat-pill:hover{border-color:#0f766e;color:#0f766e}
.gfaq-cat-pill.on{background:#0f766e;border-color:#0f766e;color:#fff;font-weight:700}
.gfaq-list{display:flex;flex-direction:column;gap:9px}
.gfaq-item{border:1px solid #e2e8f0;border-radius:11px;background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.04);overflow:hidden}
.gfaq-item.warn{border-color:#fca5a5;background:#fffbfb}
.gfaq-item summary{cursor:pointer;list-style:none;padding:12px 16px;font-weight:700;font-size:15px;color:#0f172a;display:flex;align-items:center;justify-content:space-between;gap:10px;user-select:none}
.gfaq-item.warn summary{color:#991b1b;background:#fef2f2}
.gfaq-item summary::-webkit-details-marker{display:none}
.gfaq-item summary::after{content:"▾";color:#64748b;font-size:15px;transition:transform .15s;flex-shrink:0}
.gfaq-item[open] summary::after{transform:rotate(180deg)}
.gfaq-tag{font-size:11.5px;padding:2px 8px;border-radius:999px;background:#ccfbf1;color:#0f766e;font-weight:700;margin-right:8px}
.gfaq-item.warn .gfaq-tag{background:#fee2e2;color:#b91c1c}
.gfaq-ans{padding:12px 16px 14px;border-top:1px solid #f1f5f9;font-size:14px;line-height:1.72;color:#334155}
.gfaq-ans ul,.gfaq-ans ol{margin:4px 0 6px 20px;padding:0}
.gfaq-ans li{margin-bottom:5px}
.gfaq-ans code{background:#f1f5f9;padding:1px 6px;border-radius:5px;font-family:Consolas,"Courier New",monospace;font-size:12.5px;color:#0f172a}
.gfaq-cmd{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#0f172a;color:#e2e8f0;border-radius:8px;padding:8px 12px;margin:6px 0;font-family:Consolas,"Courier New",monospace;font-size:13px;word-break:break-all}
.gfaq-copy{background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:4px 10px;font-size:12px;cursor:pointer;flex-shrink:0;font-family:inherit}
.gfaq-copy:hover{background:#0f766e;border-color:#0f766e}
`;
    document.head.appendChild(st);
  }

  let curCat = 'all';

  function renderItems() {
    const list = document.getElementById('gfaq-list');
    if (!list) return;
    const q = (document.getElementById('gfaq-search')?.value || '').trim().toLowerCase();
    const matched = FAQ_ITEMS.filter((it) => {
      if (curCat !== 'all' && it.cat !== curCat) return false;
      if (!q) return true;
      return (it.q + ' ' + it.tag + ' ' + it.html.replace(/<[^>]+>/g, ' ')).toLowerCase().includes(q);
    });
    if (!matched.length) {
      list.innerHTML = '<div style="padding:32px;text-align:center;color:#64748b;background:#fff;border-radius:12px;border:1px solid #e2e8f0;">找不到符合關鍵字的問題，試試改搜「資料夾」、「Excel」、「影片」或點上方「全部問題」。</div>';
      return;
    }
    list.innerHTML = matched.map((it, idx) => `
      <details class="gfaq-item${it.warn ? ' warn' : ''}" ${(q || idx === 0) ? 'open' : ''}>
        <summary><span><span class="gfaq-tag">${it.tag}</span>${it.q}</span></summary>
        <div class="gfaq-ans">${it.html}</div>
      </details>`).join('');
  }

  function initFaqTab() {
    const host = document.getElementById('tab-faq');
    if (!host) return;
    injectStyles();
    host.innerHTML = `
      <div class="gfaq-wrap">
        <div class="gfaq-hero">
          <div>
            <h2>💡 我猜你會遇到的問題（白話操作指南 ＆ 自救小幫手）</h2>
            <p>不用翻厚厚的說明書！直接點想看的狀況，或輸入關鍵字馬上找解法（內含 PowerShell 與 agy 一鍵複製指令）。</p>
          </div>
        </div>
        <div class="gfaq-toolbar">
          <input type="search" id="gfaq-search" class="gfaq-search" placeholder="🔍 搜尋關鍵字（例：資料夾、刪掉、Excel、影片、紅字、PowerShell、agy...）" autocomplete="off" />
          <div class="gfaq-cats" id="gfaq-cats">
            <button type="button" class="gfaq-cat-pill on" data-gfaq-cat="all">全部問題（${FAQ_ITEMS.length}）</button>
            <button type="button" class="gfaq-cat-pill" data-gfaq-cat="folder">🛑 絕對不能刪的資料夾</button>
            <button type="button" class="gfaq-cat-pill" data-gfaq-cat="daily">🆕 建檔／點名／存檔</button>
            <button type="button" class="gfaq-cat-pill" data-gfaq-cat="vid">🎬 體能／影片／掃描</button>
            <button type="button" class="gfaq-cat-pill" data-gfaq-cat="fix">🔧 紅字／當掉自救</button>
            <button type="button" class="gfaq-cat-pill" data-gfaq-cat="ps">💻 PowerShell ＆ agy</button>
          </div>
        </div>
        <div class="gfaq-list" id="gfaq-list"></div>
      </div>
    `;

    renderItems();

    document.getElementById('gfaq-search')?.addEventListener('input', renderItems);
    document.getElementById('gfaq-cats')?.addEventListener('click', (e) => {
      const p = e.target.closest('[data-gfaq-cat]');
      if (!p) return;
      curCat = p.dataset.gfaqCat;
      host.querySelectorAll('.gfaq-cat-pill').forEach((b) => b.classList.toggle('on', b === p));
      renderItems();
    });
    host.addEventListener('click', (e) => {
      const btn = e.target.closest('.gfaq-copy');
      if (!btn) return;
      const txt = btn.previousElementSibling?.textContent || '';
      if (txt && navigator.clipboard) {
        navigator.clipboard.writeText(txt).then(() => {
          btn.textContent = '✅ 已複製';
          setTimeout(() => { btn.textContent = '📋 複製'; }, 1500);
        }).catch(() => {});
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFaqTab);
  } else {
    initFaqTab();
  }
})();
