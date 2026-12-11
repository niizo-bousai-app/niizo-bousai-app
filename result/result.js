const resultContent = document.querySelector("#result-content");
let savedProgress = loadSavedProgress();
const answers = savedProgress ? savedProgress.answers : [];

function saveProgress(includeChecklist = false) {
  const checked = includeChecklist ? {} : { ...(savedProgress?.checked || {}) };
  const quantities = includeChecklist ? {} : { ...(savedProgress?.quantities || {}) };
  if (includeChecklist) {
    resultContent.querySelectorAll(".supply-item").forEach((item) => {
      const name = item.querySelector(".supply-name").textContent;
      const quantityInput = item.querySelector(".inventory-input");
      if (quantityInput) {
        const quantity = quantityInput.valueAsNumber;
        if (Number.isFinite(quantity)) quantities[name] = quantity;
        else delete quantities[name];
      }
      checked[name] = isSupplyReady(item);
    });
  }
  savedProgress = {
    version: 1,
    answers: [...answers],
    currentQuestion: savedProgress.currentQuestion,
    completed: savedProgress.currentQuestion === QUESTIONS.length - 1 && answers.length === QUESTIONS.length,
    checked,
    quantities,
    updatedAt: new Date().toISOString(),
  };
  if (writeSavedProgress(savedProgress)) {
    setStorageStatus("");
  } else {
    setStorageStatus("\u9032\u6357\u3092\u4fdd\u5b58\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f\u3002\u30d6\u30e9\u30a6\u30b6\u30fc\u306e\u4fdd\u5b58\u8a2d\u5b9a\u3092\u3054\u78ba\u8a8d\u304f\u3060\u3055\u3044\u3002");
  }
}

function restart() {
  if (!removeSavedProgress()) {
    setStorageStatus("\u4fdd\u5b58\u5185\u5bb9\u3092\u524a\u9664\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f\u3002");
    return;
  }
  location.href = "../index.html";
}

function renderAmazonLink(item) {
  if (AMAZON_SEARCH_EXCLUDED.has(item.name)) return "";
  const product = AMAZON_PRODUCT_LINKS[item.name];
  if (product) {
    return `<a class="amazon-link" href="${product.href}" target="_blank" rel="noopener noreferrer">${product.label}<span class="material-symbols-outlined" aria-hidden="true">open_in_new</span></a>`;
  }
  const query = encodeURIComponent(`防災 備蓄 ${item.name}`);
  return `<a class="amazon-link" href="https://www.amazon.co.jp/s?k=${query}" target="_blank" rel="noopener noreferrer">Amazonで防災向け商品を探す<span class="material-symbols-outlined" aria-hidden="true">open_in_new</span></a>`;
}

function getDiagnosis() {
  return DIAGNOSIS_TYPES.find((entry) => !entry.when || entry.when(answers));
}

function renderResult() {
  const diagnosis = getDiagnosis();
  const householdSize = getHouseholdSize();
  const householdComposition = getHouseholdComposition();
  const householdCounts = getHouseholdCounts();
  const waterLitres = householdSize * 3 * DAYS_OF_SUPPLIES;
  const mealCount = householdSize * 3 * DAYS_OF_SUPPLIES;
  const displayedItems = SUPPLY_ITEMS.filter((item) => !item.condition || item.condition(answers));
  const checklistGroups = CHECKLIST_CATEGORIES.map((category) => ({
    ...category,
    items: displayedItems.filter((item) => item.category === category.id),
  })).filter((category) => category.items.length > 0);
  const getStock = (item) => typeof item.stock === "function" ? item.stock(householdSize, householdCounts) : null;

  resultContent.innerHTML = `
    <div class="result-hero">
      <div>
        <div class="eyebrow"><span class="material-symbols-outlined" aria-hidden="true">auto_awesome</span>あなた専用の備蓄プラン</div>
        <h1 id="result-title">${diagnosis.name}</h1>
        <p>${diagnosis.message}</p>
        <p class="result-personalization"><span class="material-symbols-outlined" aria-hidden="true">person_check</span>ご家族の回答から作成しました。あなたの暮らしに合わせた備蓄チェックです。</p>
      </div>
    </div>
    <div class="result-grid">
      <section class="result-card needs-card" aria-labelledby="needs-title">
        <div class="card-heading">
          <span class="card-heading-icon material-symbols-outlined" aria-hidden="true">priority_high</span>
          <h2 id="needs-title">水・食料の目安（3日分）</h2>
        </div>
        <p class="needs-intro">${householdSize}人分の目安です（${householdComposition}）。</p>
        <div class="need-quantity">
          <span class="need-label">飲料水</span>
          <strong class="need-value">${waterLitres} L</strong>
          <div class="need-caption">${householdSize}人 × 1日3L × ${DAYS_OF_SUPPLIES}日分</div>
        </div>
        <div class="need-quantity">
          <span class="need-label">食料</span>
          <strong class="need-value">${mealCount}食分以上</strong>
          <div class="need-caption">${householdSize}人 × 1日3食 × ${DAYS_OF_SUPPLIES}日分</div>
        </div>
        <details class="needs-sources">
          <summary><span class="material-symbols-outlined" aria-hidden="true">info</span>目安の根拠・参考情報</summary>
          <div class="source-copy">
            <p>このアプリでは、始めやすい3日分を表示しています。食品は最低3日分、できれば1週間分、水は1人1日3Lが目安です。食料の「1日3食」は計算上の換算で、実際に必要な量は食事内容やご家庭の状況に合わせてください。</p>
            <p>携帯トイレは1人1日5回を基準に計算しています。公的資料では、可能であれば1週間分の備蓄が推奨されています。</p>
            <ul>
              <li><a href="https://www.gov-online.go.jp/useful/202407/video-286084.html" target="_blank" rel="noopener noreferrer">政府広報オンライン：災害に備えた家庭備蓄のポイント</a></li>
              <li><a href="https://www.bousai.go.jp/kohou/kouhoubousai/r06/111/news_08.html" target="_blank" rel="noopener noreferrer">防災情報のページ：トイレ備蓄の目安</a></li>
            </ul>
            <p class="source-checked">公的資料を確認：2026年12月4日</p>
          </div>
        </details>
      </section>
      <section class="result-card" aria-labelledby="advice-title">
        <div class="card-heading">
          <span class="card-heading-icon material-symbols-outlined" aria-hidden="true">lightbulb</span>
          <h2 id="advice-title">確認しておきたいこと</h2>
        </div>
        <div class="advice-list">
          <div class="advice-item"><span class="material-symbols-outlined" aria-hidden="true">check_circle</span><span>${diagnosis.advice}</span></div>
          ${answers[2] === "yes" ? '<div class="advice-item"><span class="material-symbols-outlined" aria-hidden="true">pets</span><span>避難所ごとにペットの受け入れ条件が異なります。事前に確認してください。</span></div>' : ""}
          ${answers[3] === "apartment" ? '<div class="advice-item"><span class="material-symbols-outlined" aria-hidden="true">apartment</span><span>断水や排水管の点検中はトイレを使えないことがあります。携帯トイレを用意してください。</span></div>' : ""}
          ${answers[4] === "yes" ? '<div class="advice-item"><span class="material-symbols-outlined" aria-hidden="true">medical_services</span><span>薬やケア用品が必要な方は、持ち出す分と保管場所を確認してください。</span></div>' : ""}
        </div>
      </section>
      <section class="result-card checklist-card" aria-labelledby="checklist-title">
        <div class="card-heading">
          <span class="card-heading-icon material-symbols-outlined" aria-hidden="true">checklist</span>
          <h2 id="checklist-title">備蓄品</h2>
        </div>
        <p class="checklist-intro">数量入力欄があるものは家にある量を入力してください。不足分が表示されます。その他はチェックで確認できます。</p>
        <p class="amazon-disclaimer">Amazonリンクは商品例または検索結果です。必要な数量や仕様を確認して選んでください。</p>
        <div class="checklist-progress">
          <div class="checklist-progress-label"><span>準備できたもの</span><span id="checklist-progress-text">0 / ${displayedItems.length} 項目</span></div>
          <div id="checklist-progress-bar" class="checklist-progress-track" role="progressbar" aria-label="備蓄品の準備状況" aria-valuemin="0" aria-valuemax="${displayedItems.length}" aria-valuenow="0"><span></span></div>
        </div>
        <section class="restock-summary" aria-labelledby="restock-title">
          <div class="restock-heading">
            <span class="card-heading-icon material-symbols-outlined" aria-hidden="true">shopping_cart</span>
            <h3 id="restock-title">先に買い足すもの</h3>
          </div>
          <ul id="restock-list" class="restock-list" aria-label="入力済み在庫の不足品"></ul>
          <p id="restock-note" class="restock-note" role="status" aria-live="polite"></p>
          <p class="restock-footnote">数量入力がある品だけを集計しています。数量入力のない品は、下の一覧で確認してください。</p>
        </section>
        <p id="next-mission" class="next-mission" aria-live="polite"></p>
        <div class="checklist-groups">
          ${checklistGroups.map((category) => `
            <section class="checklist-group" data-category="${category.id}" aria-labelledby="group-${category.id}">
              <div class="checklist-group-heading">
                <span class="group-icon material-symbols-outlined" aria-hidden="true">${category.icon}</span>
                <div class="group-copy"><h3 id="group-${category.id}">${category.title}</h3><p>${category.subtitle}</p></div>
                <span class="group-count">0 / ${category.items.length}</span>
              </div>
              <div class="checklist">
                ${category.items.map((item) => `
                  ${(() => {
                    const stock = getStock(item);
                    return stock ? `
                      <div class="supply-entry">
                        <div class="supply-item supply-item-quantified" data-category="${item.category}" data-target="${stock.target}" data-unit="${stock.unit}">
                          <span class="check-visual" aria-hidden="true"><span class="material-symbols-outlined">check</span></span>
                          <span class="material-symbols-outlined supply-icon" aria-hidden="true">${item.icon}</span>
                          <span class="supply-copy">
                            <span class="supply-name">${item.name}</span>
                            <span class="supply-amount">${typeof item.amount === "function" ? item.amount(householdSize, householdCounts) : item.amount}</span>
                            <span class="inventory-row"><label for="stock-${item.category}-${item.name}">家にある量</label><input id="stock-${item.category}-${item.name}" class="inventory-input" type="number" min="0" step="${stock.step || 1}" inputmode="decimal" placeholder="未入力" aria-label="${item.name}の家にある量（${stock.unit}）"><span>${stock.unit}</span></span>
                            <span class="supply-state" aria-live="polite">現在量を入力</span>
                          </span>
                          ${item.special ? '<span class="priority-tag">優先</span>' : ""}
                        </div>
                        ${renderAmazonLink(item)}
                      </div>
                    ` : `
                      <div class="supply-entry">
                        <label class="supply-item" data-category="${item.category}">
                          <input type="checkbox" aria-label="${item.name}を準備できている">
                          <span class="check-visual"><span class="material-symbols-outlined" aria-hidden="true">check</span></span>
                          <span class="material-symbols-outlined supply-icon" aria-hidden="true">${item.icon}</span>
                          <span class="supply-copy"><span class="supply-name">${item.name}</span><span class="supply-amount">${typeof item.amount === "function" ? item.amount(householdSize, householdCounts) : item.amount}</span><span class="supply-state">未確認</span></span>
                          ${item.special ? '<span class="priority-tag">優先</span>' : ""}
                        </label>
                        ${renderAmazonLink(item)}
                      </div>
                    `;
                  })()}
                `).join("")}
              </div>
            </section>
          `).join("")}
        </div>
      </section>
    </div>
    <div class="result-actions">
      <button id="image-share-button" class="button button-large" type="button"><span class="material-symbols-outlined" aria-hidden="true">image</span>画像で共有</button>
      <button id="image-download-button" class="button button-secondary" type="button"><span class="material-symbols-outlined" aria-hidden="true">download</span>画像を保存</button>
      <button id="text-share-button" class="button button-secondary" type="button"><span class="material-symbols-outlined" aria-hidden="true">share</span>結果を共有</button>
      <button id="restart-button" class="button button-secondary" type="button"><span class="material-symbols-outlined" aria-hidden="true">restart_alt</span>最初からやり直す</button>
    </div>
    <p id="share-status" class="copy-status" role="status" aria-live="polite"></p>
  `;
  resultContent.querySelectorAll(".supply-item").forEach((item) => {
    const checkbox = item.querySelector("input");
    const name = item.querySelector(".supply-name").textContent;
    const quantityInput = item.querySelector(".inventory-input");
    if (quantityInput) {
      const savedQuantity = savedProgress?.quantities?.[name];
      if (Number.isFinite(savedQuantity)) quantityInput.value = String(savedQuantity);
      quantityInput.addEventListener("input", () => {
        updateChecklistProgress();
        saveProgress(true);
      });
    } else {
      checkbox.checked = Boolean(savedProgress?.checked?.[name]);
      checkbox.addEventListener("change", () => {
        updateChecklistProgress();
        saveProgress(true);
      });
    }
  });
  updateChecklistProgress();
  document.querySelector("#image-share-button").addEventListener("click", shareImageResult);
  document.querySelector("#image-download-button").addEventListener("click", downloadResultImage);
  document.querySelector("#text-share-button").addEventListener("click", shareTextResult);
  document.querySelector("#restart-button").addEventListener("click", restart);
}

function updateChecklistProgress() {
  const items = [...resultContent.querySelectorAll(".supply-item")];
  const checkedCount = items.filter(isSupplyReady).length;
  const progressBar = resultContent.querySelector("#checklist-progress-bar");
  items.forEach((item) => {
    const state = item.querySelector(".supply-state");
    const quantityInput = item.querySelector(".inventory-input");
    let isReady;
    let hasShortage = false;
    if (quantityInput) {
      const current = quantityInput.valueAsNumber;
      const target = Number(item.dataset.target);
      const shortage = target - current;
      const unit = item.dataset.unit;
      isReady = Number.isFinite(current) && shortage <= 0;
      hasShortage = Number.isFinite(current) && shortage > 0;
      state.textContent = !Number.isFinite(current)
        ? "現在量を入力"
        : isReady
          ? "目安に達しました"
          : `不足：あと ${formatQuantity(shortage)} ${unit}`;
    } else {
      isReady = item.querySelector('input[type="checkbox"]').checked;
      state.textContent = isReady ? "用意あり" : "未確認";
    }
    state.classList.toggle("is-ready", isReady);
    state.classList.toggle("is-shortage", hasShortage);
    item.classList.toggle("is-ready", isReady);
    item.classList.toggle("has-shortage", hasShortage);
  });
  resultContent.querySelector("#checklist-progress-text").textContent = `${checkedCount} / ${items.length} 項目`;
  progressBar.setAttribute("aria-valuenow", String(checkedCount));
  progressBar.querySelector("span").style.width = `${items.length ? (checkedCount / items.length) * 100 : 0}%`;

  resultContent.querySelectorAll(".checklist-group").forEach((group) => {
    const groupItems = [...group.querySelectorAll(".supply-item")];
    const groupChecked = groupItems.filter(isSupplyReady).length;
    group.querySelector(".group-count").textContent = `${groupChecked} / ${groupItems.length}`;
    group.classList.toggle("is-complete", groupChecked === groupItems.length);
  });

  const nextItem = items.find((item) => !isSupplyReady(item) && item.querySelector(".priority-tag"))
    || items.find((item) => !isSupplyReady(item));
  const nextMission = resultContent.querySelector("#next-mission");
  if (nextItem) {
    nextMission.innerHTML = `<span class="material-symbols-outlined" aria-hidden="true">lightbulb</span><span><strong>次に確認</strong><br>${nextItem.querySelector(".supply-name").textContent}（${nextItem.querySelector(".supply-amount").textContent}）</span>`;
  } else {
    nextMission.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">check_circle</span><span><strong>すべてチェックしました</strong><br>食品や電池の期限も、ときどき確認してください。</span>';
  }
  updateRestockSummary(items);
}

function updateRestockSummary(items) {
  const restockList = resultContent.querySelector("#restock-list");
  const restockNote = resultContent.querySelector("#restock-note");
  const shortages = items
    .map((item) => {
      const input = item.querySelector(".inventory-input");
      if (!input || !Number.isFinite(input.valueAsNumber)) return null;
      const shortage = Number(item.dataset.target) - input.valueAsNumber;
      return shortage > 0 ? { item, shortage } : null;
    })
    .filter(Boolean)
    .sort((left, right) => {
      const leftPriority = left.item.querySelector(".priority-tag") ? 1 : 0;
      const rightPriority = right.item.querySelector(".priority-tag") ? 1 : 0;
      return rightPriority - leftPriority;
    });

  restockList.replaceChildren();
  shortages.forEach(({ item, shortage }) => {
    const entry = document.createElement("li");
    const name = document.createElement("span");
    const amount = document.createElement("strong");
    name.textContent = item.querySelector(".supply-name").textContent;
    amount.textContent = `あと ${formatQuantity(shortage)} ${item.dataset.unit}`;
    entry.append(name, amount);
    restockList.append(entry);
  });

  if (shortages.length) {
    restockNote.textContent = `${shortages.length}項目で不足があります。優先度の高いものから表示しています。`;
    return;
  }
  const unmeasuredItems = items.filter((item) => {
    const input = item.querySelector(".inventory-input");
    return input && !Number.isFinite(input.valueAsNumber);
  });
  restockNote.textContent = unmeasuredItems.length
    ? "家にある量を入力すると、不足分がここにまとまります。"
    : "入力した数量はすべて目安に達しています。";
}

function getShareText(includeUrl = false) {
  const diagnosis = getDiagnosis();
  const householdSize = getHouseholdSize();
  const householdComposition = getHouseholdComposition();
  const items = getChecklistItems();
  const checkedCount = items.filter((item) => item.checked).length;
  const checklist = items.map((item) =>
    `${item.checked ? "☑" : "☐"} ${item.name}：${item.amount}${item.stockStatus ? `（${item.stockStatus}）` : ""}`);
  return [
    "【家庭の備蓄チェック】",
    diagnosis.name,
    `家族構成：${householdComposition}`,
    `準備状況：${checkedCount}/${items.length}項目`,
    `水：${householdSize * 3 * DAYS_OF_SUPPLIES}L以上（1人1日3L×${DAYS_OF_SUPPLIES}日分）`,
    `食料：${householdSize * 3 * DAYS_OF_SUPPLIES}食分以上（1人1日3食×${DAYS_OF_SUPPLIES}日分）`,
    "",
    "備蓄品：",
    ...checklist,
    "",
    diagnosis.advice,
    includeUrl ? `\nアプリ：${location.href}` : "",
  ].filter(Boolean).join("\n");
}

async function copyResult(status, text, shareFallback = false) {
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    try {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.setAttribute("readonly", "");
      textArea.style.position = "fixed";
      textArea.style.opacity = "0";
      document.body.appendChild(textArea);
      try {
        textArea.select();
        copied = document.execCommand("copy");
      } finally {
        textArea.remove();
      }
    } catch {
      copied = false;
    }
  }
  status.textContent = copied
    ? "コピーしました。"
    : shareFallback
      ? "共有できませんでした。コピーも失敗しました。"
      : "コピーできませんでした。";
}

function getChecklistItems() {
  return [...resultContent.querySelectorAll(".supply-item")].map((item) => ({
    name: item.querySelector(".supply-name").textContent,
    amount: item.querySelector(".supply-amount").textContent,
    checked: isSupplyReady(item),
    stockStatus: getStockStatus(item),
    special: Boolean(item.querySelector(".priority-tag")),
  }));
}

function isSupplyReady(item) {
  const quantityInput = item.querySelector(".inventory-input");
  if (!quantityInput) return item.querySelector('input[type="checkbox"]').checked;
  const current = quantityInput.valueAsNumber;
  return Number.isFinite(current) && current >= Number(item.dataset.target);
}

function formatQuantity(quantity) {
  return new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 1 }).format(quantity);
}

function getStockStatus(item) {
  const quantityInput = item.querySelector(".inventory-input");
  if (!quantityInput || !Number.isFinite(quantityInput.valueAsNumber)) return "";
  const current = quantityInput.valueAsNumber;
  const target = Number(item.dataset.target);
  const unit = item.dataset.unit;
  const shortage = Math.max(0, target - current);
  return shortage
    ? `現在 ${formatQuantity(current)} ${unit}・あと ${formatQuantity(shortage)} ${unit}`
    : `現在 ${formatQuantity(current)} ${unit}・目安達成`;
}

function roundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function drawWrappedText(context, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const lines = [];
  let line = "";
  for (const character of Array.from(text)) {
    const candidate = line + character;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = character;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  const visibleLines = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    let lastLine = visibleLines[maxLines - 1];
    while (lastLine && context.measureText(`${lastLine}…`).width > maxWidth) {
      lastLine = Array.from(lastLine).slice(0, -1).join("");
    }
    visibleLines[maxLines - 1] = `${lastLine}…`;
  }
  visibleLines.forEach((textLine, index) => context.fillText(textLine, x, y + index * lineHeight));
  return y + visibleLines.length * lineHeight;
}

async function createResultImage() {
  if (document.fonts && document.fonts.ready) await document.fonts.ready;

  const diagnosis = getDiagnosis();
  const householdSize = getHouseholdSize();
  const householdComposition = getHouseholdComposition();
  const items = getChecklistItems();
  const checkedCount = items.filter((item) => item.checked).length;
  const columns = 2;
  const rows = Math.ceil(items.length / columns);
  const width = 1080;
  const padding = 64;
  const rowHeight = 150;
  const checklistTop = 730;
  const adviceTop = checklistTop + rows * rowHeight + 30;
  const height = adviceTop + 300;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("画像を作成できませんでした。");

  context.fillStyle = "#f3f8f5";
  context.fillRect(0, 0, width, height);
  const headerGradient = context.createLinearGradient(0, 0, width, 330);
  headerGradient.addColorStop(0, "#00554d");
  headerGradient.addColorStop(1, "#168c78");
  context.fillStyle = headerGradient;
  context.fillRect(0, 0, width, 330);
  context.fillStyle = "rgba(255,255,255,.07)";
  context.beginPath();
  context.arc(970, 32, 190, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.arc(880, 310, 115, 0, Math.PI * 2);
  context.fill();

  context.textBaseline = "top";
  context.fillStyle = "#b8eee0";
  context.font = '700 22px "Noto Sans JP", sans-serif';
  context.fillText("にいぞ防災  |  家庭の備蓄チェック", padding, 54);
  context.fillStyle = "#ffffff";
  context.font = '800 48px "Noto Sans JP", sans-serif';
  context.fillText("家庭の備蓄チェック", padding, 112);
  context.fillStyle = "#e0f4ee";
  context.font = '500 25px "Noto Sans JP", sans-serif';
  context.fillText(`${householdSize}人家族  ・  ${diagnosis.name}`, padding, 185);
  context.fillStyle = "#e0f4ee";
  context.font = '400 18px "Noto Sans JP", sans-serif';
  context.fillText(householdComposition, padding, 220);
  context.font = '400 20px "Noto Sans JP", sans-serif';
  drawWrappedText(context, diagnosis.message, padding, 255, 810, 29, 2);
  roundedRect(context, padding, 365, width - padding * 2, 230, 28);
  context.fillStyle = "#ffffff";
  context.fill();
  context.fillStyle = "#647773";
  context.font = '700 20px "Noto Sans JP", sans-serif';
  context.fillText(`${DAYS_OF_SUPPLIES}日分の備蓄目安`, padding + 34, 394);
  context.strokeStyle = "#e3ece7";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(width / 2, 438);
  context.lineTo(width / 2, 560);
  context.stroke();
  const stats = [
    { x: padding + 34, label: "飲料水", value: `${householdSize * 3 * DAYS_OF_SUPPLIES} L`, detail: "1人1日3Lを目安" },
    { x: width / 2 + 34, label: "食料", value: `${householdSize * 3 * DAYS_OF_SUPPLIES} 食以上`, detail: "1人1日3食を目安" },
  ];
  for (const stat of stats) {
    context.fillStyle = "#647773";
    context.font = '600 19px "Noto Sans JP", sans-serif';
    context.fillText(stat.label, stat.x, 449);
    context.fillStyle = "#75420f";
    context.font = '800 39px "Noto Sans JP", sans-serif';
    context.fillText(stat.value, stat.x, 481);
    context.fillStyle = "#806b52";
    context.font = '400 16px "Noto Sans JP", sans-serif';
    context.fillText(stat.detail, stat.x, 536);
  }

  context.fillStyle = "#172d2a";
  context.font = '800 27px "Noto Sans JP", sans-serif';
  context.fillText("備蓄品", padding, 632);
  context.textAlign = "right";
  context.fillStyle = "#006a60";
  context.font = '700 18px "Noto Sans JP", sans-serif';
  context.fillText(`${checkedCount} / ${items.length} 項目を準備済み`, width - padding, 638);
  context.textAlign = "left";
  roundedRect(context, padding, 674, width - padding * 2, 8, 4);
  context.fillStyle = "#dce7e2";
  context.fill();
  if (checkedCount) {
    roundedRect(context, padding, 674, (width - padding * 2) * (checkedCount / items.length), 8, 4);
    context.fillStyle = "#168c78";
    context.fill();
  }
  const gap = 16;
  const cardWidth = (width - padding * 2 - gap) / 2;
  items.forEach((item, index) => {
    const column = Math.floor(index / rows);
    const row = index % rows;
    const x = padding + column * (cardWidth + gap);
    const y = checklistTop + row * rowHeight;
    roundedRect(context, x, y, cardWidth, 138, 18);
    context.fillStyle = item.checked ? "#e8f6ef" : "#ffffff";
    context.fill();
    context.strokeStyle = item.checked ? "#b6dfd1" : "#dce7e2";
    context.lineWidth = 2;
    context.stroke();
    roundedRect(context, x + 17, y + 20, 28, 28, 8);
    context.fillStyle = item.checked ? "#006a60" : "#ffffff";
    context.fill();
    context.strokeStyle = item.checked ? "#006a60" : "#b5c8c0";
    context.stroke();
    if (item.checked) {
      context.strokeStyle = "#ffffff";
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x + 24, y + 34);
      context.lineTo(x + 29, y + 39);
      context.lineTo(x + 39, y + 27);
      context.stroke();
    }
    context.textAlign = "right";
    context.fillStyle = item.special ? "#a55318" : "#647773";
    context.font = '700 13px "Noto Sans JP", sans-serif';
    if (item.special) context.fillText("優先", x + cardWidth - 16, y + 18);
    context.textAlign = "left";
    context.fillStyle = item.checked ? "#647773" : "#172d2a";
    context.font = '700 17px "Noto Sans JP", sans-serif';
    drawWrappedText(context, item.name, x + 56, y + 20, cardWidth - 78, 23, 2);
    context.fillStyle = "#647773";
    context.font = '400 13px "Noto Sans JP", sans-serif';
    drawWrappedText(context, item.amount, x + 56, y + 66, cardWidth - 74, 18, 2);
    if (item.stockStatus) {
      context.fillStyle = item.checked ? "#006a60" : "#a55318";
      context.font = '600 13px "Noto Sans JP", sans-serif';
      drawWrappedText(context, item.stockStatus, x + 56, y + 106, cardWidth - 74, 18, 1);
    }
  });

  roundedRect(context, padding, adviceTop, width - padding * 2, 116, 22);
  context.fillStyle = "#e2f2eb";
  context.fill();
  context.fillStyle = "#006a60";
  context.font = '800 18px "Noto Sans JP", sans-serif';
  context.fillText("確認しておきたいこと", padding + 24, adviceTop + 19);
  context.fillStyle = "#435b55";
  context.font = '500 16px "Noto Sans JP", sans-serif';
  drawWrappedText(context, diagnosis.advice, padding + 24, adviceTop + 51, width - padding * 2 - 48, 24, 2);

  context.fillStyle = "#647773";
  context.font = '400 14px "Noto Sans JP", sans-serif';
  context.fillText("数量は目安です。ご家庭の状況に合わせて調整してください。", padding, adviceTop + 143);
  context.fillStyle = "#006a60";
  context.font = '600 14px "Noto Sans JP", sans-serif';
  drawWrappedText(context, location.href, padding, adviceTop + 173, width - padding * 2, 20, 2);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("画像データを作成できませんでした。"));
    }, "image/png");
  });
  return blob;
}

function downloadBlob(blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "katei-bichiku-check.png";
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

async function downloadResultImage() {
  const status = document.querySelector("#share-status");
  status.textContent = "画像を作成しています…";
  try {
    downloadBlob(await createResultImage());
    status.textContent = "画像を保存しました。";
  } catch {
    status.textContent = "画像を作成できませんでした。";
  }
}

async function shareImageResult() {
  const status = document.querySelector("#share-status");
  let blob;
  status.textContent = "画像を作成しています…";
  try {
    blob = await createResultImage();
    if (typeof File === "function" && typeof navigator.share === "function") {
      const file = new File([blob], "katei-bichiku-check.png", { type: "image/png" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "家庭の備蓄チェック", text: "家庭の備蓄チェック結果です。" });
        status.textContent = "画像を共有しました。";
        return;
      }
    }
    downloadBlob(blob);
    status.textContent = "画像を保存しました。保存した画像を共有してください。";
  } catch (error) {
    if (error && error.name === "AbortError") {
      status.textContent = "共有をキャンセルしました。";
      return;
    }
    if (blob) {
      try {
        downloadBlob(blob);
        status.textContent = "共有できなかったため、画像を保存しました。";
        return;
      } catch {
        status.textContent = "画像を共有・保存できませんでした。";
        return;
      }
    }
    status.textContent = "画像を作成できませんでした。";
  }
}

async function shareTextResult() {
  const status = document.querySelector("#share-status");
  const shareText = getShareText();
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "家庭の備蓄チェック", text: shareText, url: location.href });
      status.textContent = "共有しました。";
      return;
    } catch (error) {
      if (error && error.name === "AbortError") {
        status.textContent = "共有をキャンセルしました。";
        return;
      }
    }
  }
  await copyResult(status, getShareText(true), true);
}

if (!savedProgress || answers.length !== QUESTIONS.length || !savedProgress.completed) {
  location.href = "../index.html";
} else {
  resultContent.innerHTML = `
    <div class="result-loading" role="status" aria-live="polite">
      <span class="result-loading-icon material-symbols-outlined" aria-hidden="true">auto_awesome</span>
      <p class="result-loading-kicker">あなたの回答を確認しています</p>
      <h1 id="result-title">あなた専用の備蓄プランを作成中...</h1>
      <p class="result-loading-description">ご家族の人数や暮らしに合わせて、水・食料の目安と必要な備蓄品を整理しています。</p>
      <div class="result-loading-track" aria-hidden="true"><span></span></div>
    </div>
  `;
  window.setTimeout(() => {
    renderResult();
    saveProgress(true);
  }, 1600);
}
