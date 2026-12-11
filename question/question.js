const questionContent = document.querySelector("#question-content");
let savedProgress = loadSavedProgress();
const answers = savedProgress ? [...savedProgress.answers] : [];
let currentQuestion = savedProgress
  ? Math.min(savedProgress.currentQuestion, QUESTIONS.length - 1)
  : 0;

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
        ${currentQuestion === QUESTIONS.length - 1 ? "結果を見る" : "次の質問へ"}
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
  location.href = "../result/result.html";
}

document.querySelector("#back-button").addEventListener("click", () => {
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
  location.href = "../result/result.html";
} else {
  renderQuestion();
}
