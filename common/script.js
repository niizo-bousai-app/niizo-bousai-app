let savedProgress = loadSavedProgress();
updateResumeCard();

function updateResumeCard() {
  const resumeCard = document.querySelector("#resume-card");
  const resumeButton = document.querySelector("#menu-resume-button");
  const hasProgress = Boolean(savedProgress && savedProgress.answers.length);
  resumeCard.hidden = !hasProgress;
  resumeButton.hidden = !hasProgress;
  if (!hasProgress) return;

  const isComplete = savedProgress.completed;
  const checkedCount = Object.values(savedProgress.checked).filter(Boolean).length;
  const detail = isComplete
    ? savedProgress.gameResult
      ? `${checkedCount}\u9805\u76ee\u30c1\u30a7\u30c3\u30af\u6e08\u307f`
      : "\u8cea\u554f\u5b8c\u4e86\u30fb\u6b21\u306b\u9032\u3080\u5185\u5bb9\u3092\u9078\u3079\u307e\u3059"
    : `\u8cea\u554f${Math.min(savedProgress.answers.length, savedProgress.currentQuestion)} / ${QUESTIONS.length}\u307e\u3067\u56de\u7b54\u6e08\u307f`;
  resumeButton.textContent = isComplete && !savedProgress.gameResult ? "\u3064\u3065\u304d\u3092\u9078\u3076" : "\u7d9a\u304d\u304b\u3089";
  document.querySelector("#resume-detail").textContent = savedProgress.updatedAt
    ? `${detail} \u30fb ${new Date(savedProgress.updatedAt).toLocaleDateString("ja-JP")}\u306b\u4fdd\u5b58`
    : detail;
}

function startNewCheck() {
  if (!removeSavedProgress()) {
    setStorageStatus("\u9032\u6357\u3092\u4fdd\u5b58\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f\u3002\u30d6\u30e9\u30a6\u30b6\u30fc\u306e\u4fdd\u5b58\u8a2d\u5b9a\u3092\u3054\u78ba\u8a8d\u304f\u3060\u3055\u3044\u3002");
    return;
  }
  location.href = "question/question.html";
}

function resumeProgress() {
  if (!savedProgress) return;
  location.href = savedProgress.completed
    ? savedProgress.gameResult ? "result/result.html" : "question/question.html"
    : "question/question.html";
}

document.querySelector("#start-button").addEventListener("click", startNewCheck);
document.querySelector("#resume-button").addEventListener("click", resumeProgress);
document.querySelector("#menu-resume-button").addEventListener("click", resumeProgress);
document.querySelector('[data-menu-action="new"]').addEventListener("click", startNewCheck);
