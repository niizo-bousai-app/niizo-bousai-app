const questionContent = document.querySelector("#question-content");
const questionScreen = document.querySelector("#question-screen");
let savedProgress = loadSavedProgress();
const answers = savedProgress ? [...savedProgress.answers] : [];
let currentQuestion = savedProgress
  ? Math.min(savedProgress.currentQuestion, QUESTIONS.length - 1)
  : 0;
let showingCompletionChoice = false;

function saveProgress() {
  savedProgress = {
    version: 1,
    answers: [...answers],
    currentQuestion,
    completed: currentQuestion === QUESTIONS.length - 1 && answers.length === QUESTIONS.length,
    checked: { ...(savedProgress?.checked || {}) },
    quantities: { ...(savedProgress?.quantities || {}) },
    updatedAt: new Date().toISOString(),
  };
  if (writeSavedProgress(savedProgress)) {
    setStorageStatus("");
    return true;
  } else {
    setStorageStatus("\u9032\u6357\u3092\u4fdd\u5b58\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f\u3002\u30d6\u30e9\u30a6\u30b6\u30fc\u306e\u4fdd\u5b58\u8a2d\u5b9a\u3092\u3054\u78ba\u8a8d\u304f\u3060\u3055\u3044\u3002");
    return false;
  }
}

function clearSavedProgress() {
  if (removeSavedProgress()) {
    savedProgress = null;
    answers.length = 0;
    currentQuestion = 0;
    setStorageStatus("");
    return true;
  } else {
    setStorageStatus("\u4fdd\u5b58\u5185\u5bb9\u3092\u524a\u9664\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f\u3002");
    return false;
  }
}

function renderQuestion() {
  showingCompletionChoice = false;
  document.body.classList.remove("question-complete");
  questionScreen.classList.remove("is-complete");
  const question = QUESTIONS[currentQuestion];
  const progress = Math.round(((currentQuestion + 1) / QUESTIONS.length) * 100);
  document.querySelector("#step-label").textContent = `質問 ${currentQuestion + 1} / ${QUESTIONS.length}`;
  document.querySelector("#progress-percent").textContent = `${progress}%`;
  document.querySelector("#progress-fill").style.width = `${progress}%`;
  document.querySelector(".progress-track").setAttribute("aria-valuenow", String(currentQuestion + 1));
  document.querySelector("#back-button").setAttribute("aria-label", currentQuestion === 0 ? "スタート画面に戻る" : "前の質問に戻る");
  let selectedAnswer = answers[currentQuestion];

  questionContent.innerHTML = `
    <div class="question-icon"><span class="material-symbols-outlined" aria-hidden="true">${question.icon}</span></div>
    <p class="question-kicker">質問 ${currentQuestion + 1} / ${QUESTIONS.length}</p>
    <h2 id="question-title">${question.title}</h2>
    ${question.input ? `
      <form id="household-form" class="household-form">
        <div class="household-count-grid">
          ${HOUSEHOLD_TYPES.map(({ id, label }) => `
            <label class="household-count-field" for="household-${id}">
              <span>${label}</span>
              <span class="household-count-input">
                <input id="household-${id}" name="${id}" type="number" min="0" step="1" inputmode="numeric" value="${getHouseholdCounts(answers[currentQuestion])[id] || 0}" aria-describedby="household-hint">
                <span>人</span>
              </span>
            </label>
          `).join("")}
        </div>
        <p id="household-hint" class="household-hint">いない欄は0人にしてください。同じ人は1つの欄だけに数えます。</p>
        <button class="answer-button household-submit" type="submit">
            <span>次の質問へ</span>
            <span class="material-symbols-outlined answer-arrow" aria-hidden="true">arrow_forward</span>
        </button>
      </form>
    ` : `
      <div class="answer-options" role="group" aria-labelledby="question-title">
        ${question.options.map((option) => `
          <button class="answer-button${selectedAnswer === option.value ? " is-selected" : ""}" type="button" data-value="${option.value}" aria-pressed="${selectedAnswer === option.value}">
            <span class="material-symbols-outlined" aria-hidden="true">${option.icon}</span>
            <span>${option.label}</span>
            <span class="material-symbols-outlined answer-arrow" aria-hidden="true">${selectedAnswer === option.value ? "check_circle" : "radio_button_unchecked"}</span>
          </button>
        `).join("")}
      </div>
      <button id="question-next" class="button button-large question-next" type="button" ${selectedAnswer === undefined ? "disabled" : ""}>
        ${currentQuestion === QUESTIONS.length - 1 ? "回答を保存して進む" : "次の質問へ"}
        <span class="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
      </button>
    `}
  `;
  if (question.input) {
    const form = questionContent.querySelector("#household-form");
    const inputs = HOUSEHOLD_TYPES.map(({ id }) => form.querySelector(`#household-${id}`));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      for (const input of inputs) {
        input.setCustomValidity("");
        const count = input.value === "" ? 0 : input.valueAsNumber;
        if (!Number.isSafeInteger(count) || count < 0) {
          input.setCustomValidity("0人以上の整数を入力してください。");
          input.reportValidity();
          return;
        }
      }
      const counts = Object.fromEntries(HOUSEHOLD_TYPES.map(({ id }, index) => [
        id,
        inputs[index].value === "" ? 0 : inputs[index].valueAsNumber,
      ]));
      if (!isValidHouseholdCounts(counts)) {
        inputs[0].setCustomValidity("家族の人数を1人以上入力してください。");
        inputs[0].reportValidity();
        return;
      }
      selectAnswer(counts);
    });
    inputs.forEach((input) => input.addEventListener("input", () => input.setCustomValidity("")));
  } else {
    questionContent.querySelectorAll(".answer-button").forEach((button) => {
      button.addEventListener("click", () => {
        selectedAnswer = button.dataset.value;
        questionContent.querySelectorAll(".answer-button").forEach((optionButton) => {
          const isSelected = optionButton === button;
          optionButton.classList.toggle("is-selected", isSelected);
          optionButton.setAttribute("aria-pressed", String(isSelected));
          optionButton.querySelector(".answer-arrow").textContent = isSelected ? "check_circle" : "radio_button_unchecked";
        });
        questionContent.querySelector("#question-next").disabled = false;
      });
    });
    questionContent.querySelector("#question-next").addEventListener("click", () => selectAnswer(selectedAnswer));
  }
}

function getCompletedAnswerSummary() {
  const counts = getHouseholdCounts(answers[1]);
  const household = HOUSEHOLD_TYPES
    .filter(({ id }) => counts[id] > 0)
    .map(({ id, label }) => `${label}${counts[id]}人`)
    .join("・");
  return `家族 ${household} ・ リュック ${answers[0] === "yes" ? "準備あり" : "これから"} ・ ペット ${answers[2] === "yes" ? "いる" : "いない"} ・ 住まい ${answers[3] === "apartment" ? "集合住宅" : "一戸建て"} ・ 薬・ケア ${answers[4] === "yes" ? "必要" : "なし"}`;
}

function renderCompletionChoice() {
  showingCompletionChoice = true;
  document.body.classList.add("question-complete");
  questionScreen.classList.add("is-complete");
  currentQuestion = QUESTIONS.length - 1;
  document.querySelector("#step-label").textContent = "質問完了";
  document.querySelector("#progress-percent").textContent = "100%";
  document.querySelector("#progress-fill").style.width = "100%";
  document.querySelector(".progress-track").setAttribute("aria-valuenow", String(QUESTIONS.length));
  document.querySelector("#back-button").setAttribute("aria-label", "回答を見直す");
  questionContent.innerHTML = `
    <div class="completion-choice" aria-labelledby="question-title">
      <div class="completion-heading">
        <span class="question-icon"><span class="material-symbols-outlined" aria-hidden="true">task_alt</span></span>
        <div>
          <p class="question-kicker">5つの質問が完了しました</p>
          <h2 id="question-title">次の行き先を選びましょう</h2>
        </div>
      </div>
      <ol class="completion-progress" aria-label="これからの流れ">
        <li class="is-done"><span>✓</span>質問に回答</li>
        <li class="is-current"><span>2</span>行き先を選択</li>
        <li><span>3</span>もう一方も確認</li>
      </ol>
      <p class="completion-intro">回答は保存済みです。どちらから始めても大丈夫です。</p>
      <section class="answer-summary" aria-labelledby="answer-summary-title">
        <h3 id="answer-summary-title"><span class="material-symbols-outlined" aria-hidden="true">fact_check</span>回答のまとめ</h3>
        <p class="answer-summary-line">${getCompletedAnswerSummary()}</p>
      </section>
      <div class="route-choice-grid" aria-label="次に進むページを選択">
        <a class="route-choice-card" href="../result/result.html">
          <span class="route-choice-icon material-symbols-outlined" aria-hidden="true">checklist</span>
          <span class="route-choice-copy"><strong>備蓄プランを見る</strong><span>必要品と量をチェック</span><small>すぐに確認できます</small></span>
          <span class="route-choice-arrow material-symbols-outlined" aria-hidden="true">arrow_forward</span>
        </a>
        <a class="route-choice-card" href="../game/game.html">
          <span class="route-choice-icon material-symbols-outlined" aria-hidden="true">sports_esports</span>
          <span class="route-choice-copy"><strong>買い物ゲームで体験</strong><span>買い物で災害に備える</span><small>目安：約5〜10分</small></span>
          <span class="route-choice-arrow material-symbols-outlined" aria-hidden="true">arrow_forward</span>
        </a>
      </div>
      <p class="route-choice-reassurance"><span class="material-symbols-outlined" aria-hidden="true">save</span>選んだあとも、結果画面からもう一方を確認できます。</p>
    </div>
  `;
}

function selectAnswer(value) {
  answers[currentQuestion] = value;
  if (currentQuestion < QUESTIONS.length - 1) {
    currentQuestion += 1;
    renderQuestion();
    saveProgress();
    questionContent.classList.remove("question-transition");
    requestAnimationFrame(() => questionContent.classList.add("question-transition"));
    return;
  }
  if (!saveProgress()) return;
  renderCompletionChoice();
}

document.querySelector("#back-button").addEventListener("click", () => {
  if (showingCompletionChoice) {
    showingCompletionChoice = false;
    renderQuestion();
    return;
  }
  if (currentQuestion === 0) {
    saveProgress();
    location.href = "../index.html";
    return;
  }
  currentQuestion -= 1;
  renderQuestion();
  saveProgress();
});
document.querySelector('[data-menu-action="home"]').addEventListener("click", () => {
  location.href = "../index.html";
});
document.querySelector('[data-menu-action="resume"]').addEventListener("click", () => {
  location.reload();
});
document.querySelector('[data-menu-action="new"]').addEventListener("click", () => {
  if (!clearSavedProgress()) return;
  document.querySelector(".site-menu").open = false;
  renderQuestion();
});

if (savedProgress?.completed) {
  renderCompletionChoice();
} else {
  renderQuestion();
}
