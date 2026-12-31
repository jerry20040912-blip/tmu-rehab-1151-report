(() => {
  'use strict';

  const FAQ_ITEMS = [
    {
      cat: 'folder',
      warn: true,
      tag: '🛑 超級重要',
      q: '電腦裡面哪些資料夾「絕對不可以刪掉或改名」？裡面分別存什麼？',
      html: `整理電腦桌面時，下面這 <b>7 個位置</b>只要刪掉、剪下搬家或改名，系統就會找不到資料：<ol>
        <li><b>桌面\\【個案系統】\\個案系統資料\\</b>：存全館每位長輩的個人資料（11 張評估表：基本資料、收案基準、ADL 巴氏量表、體能測試、器材負重、每天訓練紀錄），以及「結案個案」、「已刪除個案」留底。<span style="color:#b91c1c;font-weight:700;">刪掉＝全部長輩電子病歷消失！</span></li>
        <li><b>桌面\\【個案系統】\\幸福學苑作業系統\\data\\</b>：存每日點名與請假紀錄、收費規則、每週固定班表、主責名單（<code>db.json</code>）、停課公告範本（<code>template_notice.docx</code>）、系統運作紀錄（<code>server.log</code>）與自動備份（<code>backups\\</code>）。<span style="color:#b91c1c;font-weight:700;">刪掉＝點名與帳務紀錄歸零！</span></li>
        <li><b>桌面\\【個案系統】\\幸福學苑作業系統\\（整個資料夾）</b>：整合系統的後台引擎、網頁程式與 <code>匯出報表\\</code>，搬走或刪掉會讓捷徑「★自立賦能健康館整合系統」整個打不開。</li>
        <li><b>桌面\\TUG\\（及裡面每位長輩姓名的子資料夾）</b>：存所有長輩從初評到複評拍好的 TUG 走路影片，刪掉就無法播放雙影片對比。</li>
        <li><b>桌面\\【個案系統】底下的三個掃描夾（器材設定表\\、體能測試表\\、賦能活動實施紀錄表\\）</b>：存手寫表單拍照待入檔照片，以及核對後自動歸檔的「已入檔\\」歷史原圖。</li>
        <li><b>桌面\\★交接資料\\...\\每月使用次數〈收費統計表〉_含查詢.xlsx（及行愛記帳單夾）</b>：從右上角「⚙️ 進階 Excel 同步 ▾ → 將網站資料寫回主 Excel」及開立每月記帳單時指定讀寫的檔案，不可隨意改名。</li>
        <li><b>桌面\\自立賦能健康館\\公告\\ 與 桌面\\【個案系統】\\自立賦能健康館個案系統_整合版.html</b>：前者存印出的停課公告 Word 檔，後者是未來伺服器若壞掉時離線開啟個案資料的單機備援檔。</li>
      </ol>`
    },
    {
      cat: 'daily',
      tag: '🧭 介面導覽',
      q: '第一次點進分頁怎麼直接就是操作畫面？右上角「🟢 所有修改已自動存檔」和「⚙️ 進階 Excel 同步」是什麼？',
      html: `<ul>
        <li><b>一按就進主畫面</b>：點「📝 出席統計系統」、「📊 月結與每週統計」、「🧾 個人每月使用明細」、「🖨️ 停課公告印製」、「📷 紙本表單辨識入檔」或「👥 個案與主責名單」，都會直接打開最常用的畫面；想切同一區的其他功能就點上方小切換鈕，想看整區卡片介紹可點左上角 <b>「📋 功能總覽」</b>。</li>
        <li><b>🟢 所有修改已自動存檔（兼連線心跳燈）</b>：每次點名、請假、改名單或編輯個案都會立刻自動寫進本機資料庫，系統每 10 秒會檢查一次後台是否活著。如果後台意外斷線，這顆綠燈會立刻變成 <b>「🔴 後台已斷線（點此恢復）」</b> 提前警告您！</li>
        <li><b>⚙️ 進階 Excel 同步 ▾</b>：平時都已經自動存檔，這個下拉選單不用每天按；只有當您「另外直接打開 Excel 改過總表」或要手動更新主統計表時，才打開它按「📤 將網站資料寫回主 Excel」或「🔄 從主 Excel 重新讀入」。</li>
      </ul>`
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
      q: '每天早上或下午點名怎麼點？請假、補課或固定班表要改怎麼辦？',
      html: `<ol>
        <li><b>① 確認名單狀態</b>：進「📝 出席統計系統」選好日期與上午／下午時段，固定名單會自動帶出；沒來的人可改按<b>「未到」</b>或<b>「請假」</b>（請假不計費，只留紀錄）。</li>
        <li><b>② 今天臨時來上課的人</b>：在下方<b>「＋ 今天臨時來上課的人（補課／調課／臨時加人）」</b>直接點選姓名即可加進這場。</li>
        <li><b>③ 最後按右下角</b>：點<b>「✅ 送出今日點名（X 筆）」</b>就同步更新月結、每週出席與個人使用明細！</li>
        <li><b>修改以後每週固定班表</b>：調整好當場名單後點清單右上角<b>「📌 設為以後每週固定班表」</b>，或點右上角<b>「🗓️ 管理每週預設排班」</b>一次勾選星期一～六固定學員。</li>
      </ol>`
    },
    {
      cat: 'daily',
      tag: '💾 存檔與跨頁改計費',
      q: '在個案系統改資料怎麼沒看到存檔鈕？想改床號或計費金額要去哪改？',
      html: `<ul>
        <li><b>完全不用找存檔鍵</b>：個案系統內每填完一格、點完一個勾選框都會<b>自動即時存檔</b>，上方會顯示「已儲存 HH:MM」；打錯字點右上方<b>「↶ 復原」</b>可退回最多 50 步。</li>
        <li><b>一秒修改計費金額／床號／主責</b>：在個案系統看某位長輩時，不用自己跳出去找名單！直接點右上方<b>「💳 改計費/床號」</b>就能開啟設定視窗；點<b>「📊 出席收費」</b>可直接看該位長輩的歷次上課與收費明細。</li>
      </ul>`
    },
    {
      cat: 'daily',
      tag: '🗑️ 結案與誤刪救回',
      q: '長輩請長假、停課或結案一定要填原因嗎？不小心按到「刪除」怎麼救回來？',
      html: `<ul>
        <li><b>暫停／停服／結案（原因可不填）</b>：千萬別直接刪除！請在「👥 個案與主責名單」點<b>「⏸ 結案/停服」</b>，或在個案系統右上方按<b>「結案／停服」</b>選擇狀態；<b>「主要原因」為選填，可不填直接按「✅ 確認儲存狀態」</b>（實體檔會自動收到「結案個案」夾）。日後長輩回來只要按「▶️ 恢復/異動」或「▶️ 恢復服務」就能一鍵回來！</li>
        <li><b>不小心按到「🗑️ 刪除」</b>：放心！資料不會消失！到「👥 個案與主責名單」下方展開<b>「🗑️ 已刪除個案留底區」</b>按「↩️ 還原」（個案系統誤刪則點左下角「🗑️ 刪除留底」還原）。</li>
        <li><b>重大誤改想回溯整份資料庫</b>：可從 <code>桌面\\【個案系統】\\幸福學苑作業系統\\data\\backups\\</code> 複製事前的 <code>db_YYYYMMDD_*.json</code> 覆蓋回 <code>data\\db.json</code>。</li>
      </ul>`
    },
    {
      cat: 'fix',
      tag: '📊 Excel 同步失敗',
      q: '從「⚙️ 進階 Excel 同步 ▾ → 將網站資料寫回主 Excel」跳出紅字寫不進去怎麼辦？',
      html: `<p><b>99% 的原因只有一個：</b>電腦下方工具列還開著《每月使用次數〈收費統計表〉_含查詢.xlsx》沒關！</p>
      <p>Windows 只要看到某個 Excel 檔正在被開啟，就會鎖住不讓程式寫入。只要<b>先把 Microsoft Excel 存檔完全關閉</b>，再回網頁執行一次寫回就立刻成功！（每次同步前系統都會自動建立安全備份）</p>`
    },
    {
      cat: 'fix',
      tag: '🔴 後台斷線或紅字',
      q: '右上角變成「🔴 後台已斷線」，或送出時跳出後台斷線／儲存失敗怎麼辦？',
      html: `<ul>
        <li><b>先看右下角工作列系統列</b>：確認有沒有綠底白字<b>「自」</b>小圖示。如果沒有，代表背景服務被關閉或重開機後尚未啟動，到 <code>桌面\\【個案系統】</code> 重新雙擊<b>「★自立賦能健康館整合系統」</b>叫醒即可（再按一下右上角紅燈或 F5 就會變回綠燈，原本畫面上沒送出的資料可以重新按送出）。</li>
        <li><b>如果您是單獨直接打開舊版離線 HTML 檔</b>：瀏覽器重開後會忘記授權，點左下角<b>「⚙️ 工具 → 選擇」</b>重新選取 <code>桌面\\【個案系統】\\個案系統資料</code> 並允許編輯即可。</li>
      </ul>`
    },
    {
      cat: 'vid',
      tag: '🎬 進步成果與傳 LINE',
      q: '「🌟 體能進步成果」頁的圖卡、對比影片跟成長回顧怎麼傳到 LINE？',
      html: `<ul>
        <li><b>💬 傳進步圖卡到 LINE</b>：會自動畫好體能進步總結圖卡 PNG、<b>直接把圖片複製進剪貼簿</b>，並幫您切到電腦版 LINE 搜尋該位個案；進入聊天室後按 <b>Ctrl + V</b> 就能把圖片貼上傳送！（若只想存檔不開 LINE，點旁邊的<b>「💾 僅下載圖卡」</b>）</li>
        <li><b>🎬 製作＆傳送對比影片</b>：點擊後會先開啟設定視窗讓您確認起跑點與播放倍速，再選擇「💾 僅製作並下載」或「💬 一鍵製作並傳送 LINE」；下方全部影片列表預設收合，點<b>「▸ 快速切換全部影片」</b>即可展開挑選放左側或右側。</li>
        <li><b>✨ 賦能成長回顧</b>：用全螢幕動畫播放入館至今的里程碑，最後一頁也能直接按「💬 一鍵複製回顧圖卡切到 LINE」。</li>
        <li><b>側欄暖色「TUG 變慢 +X秒」徽章</b>：代表最新測驗秒數比初次稍慢，提醒團隊多留意訓練強度或身體狀況。</li>
      </ul>`
    },
    {
      cat: 'vid',
      tag: '🎥 TUG 自動改檔名',
      q: 'TUG 走路影片丟進電腦要自己改檔名嗎？為什麼有時在進步成果頁看不到？',
      html: `<p><b>✨ 系統會自動幫你改檔名＋分類歸檔！</b>只要整合系統啟動著，您不用自己手動改檔名：</p>
      <ol>
        <li><b>自動改檔名與歸檔規則</b>：把拍好的 TUG 影片（支援 <code>.mp4 / .mov / .m4v / .webm / .mkv / .avi</code>）放進 <code>桌面\\TUG\\</code> 或長輩子資料夾後，系統會自動辨識影片畫面姓名／小白板與日期，整理並重新命名為：<br><code>TUG\\&lt;姓名&gt;\\YYYYMMDD_&lt;姓名&gt;TUG_&lt;n&gt;.&lt;ext&gt;</code>（例如 <code>20261222_王○○TUG_1.mp4</code>）。</li>
        <li><b>如果一直沒出現在畫面上怎麼辦？</b>請確認：<br>• <code>桌面\\TUG\\</code> 裡的長輩子資料夾名稱必須跟系統裡的<b>長輩姓名「一字不差」</b>；<br>• 若影片畫面沒有清楚拍到名字，可直接放進對應姓名的子資料夾，再到「📁 個案系統」左下角按 🔄 <b>重新檢查影片</b>即可！</li>
      </ol>`
    },
    {
      cat: 'vid',
      tag: '📦 匯出中心與報表',
      q: '所有 Excel、個人明細、停課公告要從哪裡一次下載？評價表需要自己算嗎？',
      html: `<ul>
        <li><b>📦 匯出中心</b>：點上方分頁「📦 匯出中心」可一次下載全館各類 Excel／Word 報表（把滑鼠移到報表按鈕上還會先預覽表格長什麼樣子），下方也能直接搜尋打開過去匯出的歷史檔案。</li>
        <li><b>評價表與計分方式</b>：全自動帶入！進步成果頁預設「採計方式：評價表規則（初測取較差／複測取較佳）」，完全比照 Polaris 評估規則，也可隨時切換為「每次最佳成績」。</li>
        <li><b>🖨️ 停課公告印製</b>：挑選國定假日或停課區間後，可選擇列印 A4 或匯出 Word（<code>.docx</code>），勾選「列印或匯出 Word 時自動把停課日寫入每日出席登錄行事曆」就不怕排班誤點。</li>
      </ul>`
    },
    {
      cat: 'vid',
      warn: true,
      tag: '📷 AI 掃描與隱私',
      q: '紙本表單怎麼掃描入檔？沒有設定 Gemini 金鑰怎麼辦？哪些資料不能丟雲端 AI？',
      html: `<ul>
        <li><b>沒設定金鑰會提醒</b>：進到「📷 紙本表單辨識入檔中心」若還沒填 Google Gemini API Key，畫面上方會亮黃色提醒條，按<b>「🔑 立即前往設定金鑰」</b>即可填入並儲存免費金鑰。</li>
        <li><b>個案表單掃描（兩步驟）</b>：把初評表／ADL／IADL／特殊事件照片或 PDF 上傳（也可直接按 Ctrl+V 貼上截圖）→ 按<b>「🤖 步驟 1：開始 AI 智慧辨識」</b> → 微調確認後按<b>「✅ 步驟 2：核對無誤後寫入系統」</b>。</li>
        <li><b>✨ 三資料夾自動監看與改檔名</b>：把紙本拍照丟進 <code>桌面\\【個案系統】</code> 底下的 <code>體能測試表\\</code>、<code>器材設定表\\</code> 或 <code>賦能活動實施紀錄表\\</code>，系統會自動辨識改名為標準格式並跳出待核對通知，核對完原圖會自動移進「<code>已入檔\\</code>」夾收好！</li>
        <li><b>🛑 雲端 AI 隱私紅線</b>：拍到<b>長輩真實姓名、身分證字號、地址電話、病歷</b>之圖片，若未經醫院資安審查與個案／家屬書面同意，請務必改採人工手動建檔或先遮蔽敏感個資再掃描！</li>
      </ul>`
    },
    {
      cat: 'fix',
      tag: '🧯 系統打不開／自救',
      q: '雙擊桌面捷徑沒反應，或網頁出現「無法連上網站 localhost:8765」怎麼救？',
      html: `<ol>
        <li><b>先檢查右下角系統列小圖示</b>：找看看 Windows 工作列右下角（或點 <code>^</code> 隱藏圖示）有沒有綠底白字<b>「自」</b>圖示，點右鍵可看<b>「📋 查看運作日誌 (server.log)」</b>、按<b>「🔄 重啟工作引擎」</b>或先按<b>「⏻ 安全結束後台系統」</b>再重開。</li>
        <li><b>若捷徑重擊仍卡住</b>：按 <b>Ctrl + Shift + Esc</b> 開啟「工作管理員」，結束背景殘留的 <code>Windows PowerShell</code> 工作後，回到 <code>桌面\\【個案系統】</code> 重新雙擊 <b>「★自立賦能健康館整合系統」</b>。</li>
        <li><b>看啟動錯誤訊息</b>：可雙擊 <code>幸福學苑作業系統\\★啟動幸福學苑作業系統.bat</code> 或檢視 <code>data\\server.log</code>。</li>
        <li><b>零鎖死保底</b>：就算整套網頁打不開，仍可直接打開《每月使用次數〈收費統計表〉_含查詢.xlsx》照常計費，或用獨立單機版「<code>自立賦能健康館個案系統_整合版.html</code>」離線開啟個案檔案！</li>
      </ol>`
    },
    {
      cat: 'ps',
      tag: '💻 PowerShell',
      q: '怎麼打開 PowerShell 查看系統狀態、重開引擎、跑測試，或一鍵複製備份？',
      html: `<p>打開 <code>桌面\\【個案系統】\\幸福學苑作業系統</code> 資料夾 → 點上方路徑白條 → 輸入 <code>powershell</code> 按 Enter 即可開啟終端機。常用指令（點右側直接複製）：</p>
      <div><b>1. 檢查 Port 8765 多執行緒引擎有無活著：</b></div>
      <div class="gfaq-cmd"><span>Invoke-RestMethod http://localhost:8765/api/health</span><button type="button" class="gfaq-copy">📋 複製</button></div>
      <div><b>2. 關掉背景卡住的舊 PowerShell 引擎：</b></div>
      <div class="gfaq-cmd"><span>Get-Process powershell | Where-Object { $_.Id -ne $PID } | Stop-Process -Force</span><button type="button" class="gfaq-copy">📋 複製</button></div>
      <div><b>3. 手動啟動背景常駐系統列版本（或顯示視窗偵錯）：</b></div>
      <div class="gfaq-cmd"><span>powershell -NoProfile -ExecutionPolicy Bypass -File "server.ps1" -Port 8765 -OpenBrowser</span><button type="button" class="gfaq-copy">📋 複製</button></div>
      <div><b>4. 執行系統全流程自動化體檢腳本（檢查全部畫面與示範版無報錯）：</b></div>
      <div class="gfaq-cmd"><span>powershell -STA -NoProfile -ExecutionPolicy Bypass -File "tests\\e2e_verify.ps1"</span><button type="button" class="gfaq-copy">📋 複製</button></div>
      <div><b>5. 一鍵幫整個【個案系統】複製日期備份到桌面：</b></div>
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
        <li><b>把資料夾檔案清冊一秒存成 Excel CSV 表格</b>：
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
.gfaq-hero-btns{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.gfaq-manual-btn{display:inline-flex;align-items:center;gap:6px;background:#fff;color:#0f766e;border:1px solid rgba(255,255,255,.85);border-radius:9px;padding:9px 15px;font-size:14px;font-weight:700;text-decoration:none;white-space:nowrap;cursor:pointer;font-family:inherit;box-shadow:0 2px 6px rgba(15,23,42,.12);transition:.15s}
.gfaq-manual-btn:hover{background:#f0fdfa;color:#115e59;transform:translateY(-1px)}
.gfaq-manual-sub{display:inline-flex;align-items:center;gap:4px;background:rgba(255,255,255,.15);color:#fff;border:1px solid rgba(255,255,255,.45);border-radius:9px;padding:9px 12px;font-size:13px;font-weight:600;text-decoration:none;white-space:nowrap;transition:.15s}
.gfaq-manual-sub:hover{background:rgba(255,255,255,.26)}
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
      list.innerHTML = '<div style="padding:32px;text-align:center;color:#64748b;background:#fff;border-radius:12px;border:1px solid #e2e8f0;">找不到符合關鍵字的問題，試試改搜「資料夾」、「Excel」、「影片」、「斷線」或點上方「全部問題」。</div>';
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
            <p>不用翻厚厚的說明書！直接點想看的狀況，或輸入關鍵字馬上找解法（內含最新系統列檢查、LINE 傳圖卡、與一鍵複製指令）。</p>
          </div>
          <div class="gfaq-hero-btns">
            <button type="button" id="gfaq-open-manual-tab" class="gfaq-manual-btn">📖 直接看圖文操作手冊</button>
            <a href="./manual.html" target="_blank" rel="noopener" class="gfaq-manual-sub" title="另開瀏覽器新分頁，方便雙螢幕對照操作">↗ 新分頁</a>
          </div>
        </div>
        <div class="gfaq-toolbar">
          <input type="search" id="gfaq-search" class="gfaq-search" placeholder="🔍 搜尋關鍵字（例：資料夾、請假、結案、LINE、圖卡、斷線、Excel、影片...）" autocomplete="off" />
          <div class="gfaq-cats" id="gfaq-cats">
            <button type="button" class="gfaq-cat-pill on" data-gfaq-cat="all">全部問題（${FAQ_ITEMS.length}）</button>
            <button type="button" class="gfaq-cat-pill" data-gfaq-cat="folder">🛑 絕對不能刪的資料夾</button>
            <button type="button" class="gfaq-cat-pill" data-gfaq-cat="daily">🆕 導覽／點名／結案</button>
            <button type="button" class="gfaq-cat-pill" data-gfaq-cat="vid">🎬 成果圖卡／影片／掃描</button>
            <button type="button" class="gfaq-cat-pill" data-gfaq-cat="fix">🔧 斷線／紅字自救</button>
            <button type="button" class="gfaq-cat-pill" data-gfaq-cat="ps">💻 PowerShell ＆ agy</button>
          </div>
        </div>
        <div class="gfaq-list" id="gfaq-list"></div>
      </div>
    `;

    renderItems();

    document.getElementById('gfaq-search')?.addEventListener('input', renderItems);
    document.getElementById('gfaq-open-manual-tab')?.addEventListener('click', () => {
      document.querySelector('.nav-tab[data-tab="manual"]')?.click();
    });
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
