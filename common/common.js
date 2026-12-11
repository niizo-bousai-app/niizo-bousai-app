// ============================================================
// はじめて編集する方へ：
// この上部の設定を書き換えると、質問・診断コメント・備蓄品を変更できます。
// 表示や画面の動きは、下の処理部分がこの設定を読み込んで自動で作ります。
// ============================================================

// 質問文、アイコン、選択肢を上から順番に設定します。
// 選択肢の value は診断結果や備蓄品の条件にも使うため、変更するときは
// 下にある「診断タイプ」「備蓄アイテム一覧」の条件も同じ値にしてください。
const QUESTIONS = [
  {
    icon: "backpack",
    title: "家に防災リュックはありますか？",
    options: [
      { label: "はい", value: "yes", icon: "task_alt" },
      { label: "いいえ", value: "no", icon: "inventory_2" },
    ],
  },
  {
    icon: "groups",
    title: "一緒に備える家族は何人ですか？",
    input: true,
  },
  {
    icon: "pets",
    title: "ペットはいますか？",
    options: [
      { label: "はい", value: "yes", icon: "pets" },
      { label: "いいえ", value: "no", icon: "sentiment_satisfied" },
    ],
  },
  {
    icon: "apartment",
    title: "住まいはマンション・アパートですか？",
    options: [
      { label: "マンション・アパート", value: "apartment", icon: "apartment" },
      { label: "一戸建て", value: "house", icon: "home" },
    ],
  },
  {
    icon: "health_and_safety",
    title: "薬や特別なケアが必要な方はいますか？",
    options: [
      { label: "はい", value: "yes", icon: "medical_services" },
      { label: "いいえ", value: "no", icon: "favorite" },
    ],
  },
];

// 条件は上から確認し、最初に当てはまった内容を表示します。
// 条件に当てはまらない場合は、最後の項目を表示します。
const DIAGNOSIS_TYPES = [
  {
    when: (a) => a[4] === "yes",
    name: "薬・ケア用品を確認",
    message: "薬やケア用品は、災害時にすぐ持ち出せる場所にまとめておきましょう。",
    advice: "処方薬が途切れた場合の対応は、主治医や薬剤師に確認しておくと安心です。",
  },
  {
    when: (a) => a[2] === "yes" && a[3] === "apartment",
    name: "ペットと避難する準備",
    message: "ペット用品に加えて、集合住宅では断水時のトイレも確認しておきましょう。",
    advice: "避難所のペット受け入れ条件と、移動に使うケージやリードを確認してください。",
  },
  {
    when: (a) => a[3] === "apartment",
    name: "集合住宅のトイレ対策",
    message: "断水や排水管の点検中は、トイレが使えないことがあります。",
    advice: "水が流せないときに備えて、携帯トイレと処理袋を用意しておきましょう。",
  },
  {
    when: (a) => a[2] === "yes",
    name: "ペット用品を確認",
    message: "ペット用の食料や水、トイレ用品も人の備蓄と分けて確認しましょう。",
    advice: "フードや薬に加えて、写真・ワクチン記録・連絡先もまとめておきましょう。",
  },
  {
    when: (a) => a[0] === "yes",
    name: "備蓄品の期限を確認",
    message: "備蓄リュックの中身と、食品・電池の期限を確認してみましょう。",
    advice: "使った分を補充し、家族にも置き場所を伝えておきましょう。",
  },
  {
    name: "まずは水・食料・トイレ",
    message: "一度にそろえなくても大丈夫です。家にあるものを確認するところから始めましょう。",
    advice: "普段食べている食品を少し多めに買い、使った分を補充すると続けやすくなります。",
  },
];

// 家庭に合わせて表示する備蓄アイテムです。
// condition を省略したアイテムはすべての家庭に表示されます。
// special は優先アイテムとして目立つラベルを付けます。
const SUPPLY_ITEMS = [
  { name: "飲料水", icon: "water_drop", category: "basics", amount: (size) => `${size * 3 * DAYS_OF_SUPPLIES}L（1人1日3L×${DAYS_OF_SUPPLIES}日分）`, stock: (size) => ({ target: size * 3 * DAYS_OF_SUPPLIES, unit: "L", step: "0.1" }), special: true },
  { name: "主食（ご飯・パンなど）", icon: "rice_bowl", category: "basics", amount: (size) => `${size * 3 * DAYS_OF_SUPPLIES}食（1人1日3食×${DAYS_OF_SUPPLIES}日分）`, stock: (size) => ({ target: size * 3 * DAYS_OF_SUPPLIES, unit: "食" }), special: true },
  { name: "おかず（缶詰・レトルトなど）", icon: "lunch_dining", category: "basics", amount: (size) => `${size * 3 * DAYS_OF_SUPPLIES}食分`, stock: (size) => ({ target: size * 3 * DAYS_OF_SUPPLIES, unit: "食" }), special: true },
  { name: "携帯トイレ（凝固剤・処理袋）", icon: "wc", category: "basics", amount: (size) => `${size * 5 * DAYS_OF_SUPPLIES}回分（1人1日5回×${DAYS_OF_SUPPLIES}日分）`, stock: (size) => ({ target: size * 5 * DAYS_OF_SUPPLIES, unit: "回分" }), special: true },
  { name: "常備薬・お薬手帳", icon: "medication", category: "family", amount: "必要な方の処方薬を最低7日分", condition: (a) => a[4] === "yes", special: true },
  { name: "ケア用品・使い慣れた日用品", icon: "health_and_safety", category: "family", amount: "必要な方ごとに7日分", condition: (a) => a[4] === "yes" },
  { name: "普段使う補助具", icon: "accessible", category: "family", amount: "眼鏡・補聴器・入れ歯・杖など、使うものを確認", condition: (a) => getHouseholdCounts(a[1]).senior > 0 },
  { name: "紙おむつ", icon: "baby_changing_station", category: "family", amount: (_size, counts) => `${counts.baby * 8 * DAYS_OF_SUPPLIES}枚（赤ちゃん1人1日8枚を目安）`, stock: (_size, counts) => ({ target: counts.baby * 8 * DAYS_OF_SUPPLIES, unit: "枚" }), condition: (a) => getHouseholdCounts(a[1]).baby > 0, special: true },
  { name: "おしりふき", icon: "sanitizer", category: "family", amount: (_size, counts) => `${counts.baby}パック（80枚程度入りを赤ちゃん1人1パック）`, stock: (_size, counts) => ({ target: counts.baby, unit: "パック" }), condition: (a) => getHouseholdCounts(a[1]).baby > 0 },
  { name: "粉ミルク・液体ミルク", icon: "baby_changing_station", category: "family", amount: "使う場合：製品表示に沿って普段の授乳量を3日分", condition: (a) => getHouseholdCounts(a[1]).baby > 0, special: true },
  { name: "離乳食", icon: "lunch_dining", category: "family", amount: "必要な月齢の場合：普段食べているものを3日分", condition: (a) => getHouseholdCounts(a[1]).baby > 0 },
  { name: "ペットフード", icon: "pets", category: "family", amount: "ペットごとに5〜7日分", condition: (a) => a[2] === "yes", special: true },
  { name: "ペット用飲み水", icon: "water_drop", category: "family", amount: "ペットごとに5〜7日分", condition: (a) => a[2] === "yes", special: true },
  { name: "ペットシーツ・トイレ用品", icon: "crib", category: "family", amount: "ペットごとに5〜7日分", condition: (a) => a[2] === "yes" },
  { name: "懐中電灯", icon: "flashlight_on", category: "power", amount: "2個（すぐ使える場所に分散）", stock: () => ({ target: 2, unit: "個" }) },
  { name: "予備電池", icon: "battery_charging_full", category: "power", amount: "4本（懐中電灯の規格に合わせる）", stock: () => ({ target: 4, unit: "本" }) },
  { name: "モバイルバッテリー", icon: "battery_charging_full", category: "power", amount: (size) => `${size}台（1人1台）`, stock: (size) => ({ target: size, unit: "台" }) },
  { name: "充電ケーブル", icon: "cable", category: "power", amount: (size) => `${size}本（1人1本）`, stock: (size) => ({ target: size, unit: "本" }) },
  { name: "ウェットティッシュ", icon: "sanitizer", category: "daily", amount: (size) => `${size}パック（1人1パック・30枚入りを目安）`, stock: (size) => ({ target: size, unit: "パック" }) },
  { name: "マスク", icon: "masks", category: "daily", amount: (size) => `${size * DAYS_OF_SUPPLIES}枚（1人1日1枚×${DAYS_OF_SUPPLIES}日分）`, stock: (size) => ({ target: size * DAYS_OF_SUPPLIES, unit: "枚" }) },
  { name: "歯ブラシ", icon: "health_and_safety", category: "daily", amount: (size) => `${size}本（1人1本）`, stock: (size) => ({ target: size, unit: "本" }) },
  { name: "現金", icon: "payments", category: "daily", amount: (size) => `${size * 3000}円程度（1人3,000円を目安）`, stock: (size) => ({ target: size * 3000, unit: "円" }) },
  { name: "身分証のコピー", icon: "badge", category: "daily", amount: (size) => `${size}人分`, stock: (size) => ({ target: size, unit: "人分" }) },
];

const DAYS_OF_SUPPLIES = 3;
const HOUSEHOLD_TYPES = [
  { id: "adult", label: "大人" },
  { id: "child", label: "子ども" },
  { id: "senior", label: "高齢者" },
  { id: "baby", label: "赤ちゃん" },
];
const CHECKLIST_CATEGORIES = [
  { id: "basics", title: "水・食料・トイレ", subtitle: "まず必要なもの", icon: "emergency" },
  { id: "family", title: "家族・ペット用品", subtitle: "必要な家庭のみ", icon: "family_restroom" },
  { id: "power", title: "停電・連絡", subtitle: "明かりと充電", icon: "offline_bolt" },
  { id: "daily", title: "衛生用品・貴重品", subtitle: "避難生活で使うもの", icon: "health_and_safety" },
];
const AMAZON_PRODUCT_LINKS = {
  "飲料水": {
    href: "https://www.amazon.co.jp/dp/B09F6KG6VQ",
    label: "商品例: アイリスオーヤマ 5年保存水（2L×6本）",
  },
  "主食（ご飯・パンなど）": {
    href: "https://www.amazon.co.jp/dp/B083TSYM18",
    label: "商品例: 尾西食品 非常食9食セット（1人3日分）",
  },
  "おかず（缶詰・レトルトなど）": {
    href: "https://www.amazon.co.jp/dp/B07TTLGFRR",
    label: "商品例: 美味しい防災食 おかず9種セット",
  },
  "携帯トイレ（凝固剤・処理袋）": {
    href: "https://www.amazon.co.jp/dp/B0HR9T4KY7",
    label: "商品例: アイリスオーヤマ 非常用トイレ50回分",
  },
  "懐中電灯": {
    href: "https://www.amazon.co.jp/dp/B07SVG1JQ1",
    label: "商品例: Panasonic 防水LED懐中電灯",
  },
  "モバイルバッテリー": {
    href: "https://www.amazon.co.jp/dp/B0DRFSZC5F",
    label: "商品例: Anker 20,000mAh モバイルバッテリー",
  },
};
const AMAZON_SEARCH_EXCLUDED = new Set([
  "常備薬・お薬手帳",
  "ケア用品・使い慣れた日用品",
  "普段使う補助具",
  "現金",
  "身分証のコピー",
]);

const STORAGE_KEY = "niizo-bousai-check-v1";

function setStorageStatus(message) {
  const status = document.querySelector("#storage-status");
  if (status) status.textContent = message;
}

function isValidHouseholdCounts(counts) {
  if (!counts || typeof counts !== "object") return false;
  const values = HOUSEHOLD_TYPES.map(({ id }) => counts[id]);
  return values.every((count) => Number.isSafeInteger(count) && count >= 0)
    && Number.isSafeInteger(values.reduce((total, count) => total + count, 0))
    && values.some((count) => count > 0);
}

function isValidProgress(progress) {
  if (!progress || progress.version !== 1 || !Array.isArray(progress.answers)
      || progress.answers.length > QUESTIONS.length || !Number.isInteger(progress.currentQuestion)
      || progress.currentQuestion < 0 || progress.currentQuestion >= QUESTIONS.length
      || !progress.checked || typeof progress.checked !== "object"
      || (progress.quantities && typeof progress.quantities !== "object")) return false;
  const validAnswers = [
    ["yes", "no"],
    null,
    ["yes", "no"],
    ["apartment", "house"],
    ["yes", "no"],
  ];
  return progress.answers.every((answer, index) => {
    if (index === 1) {
      if (Number.isSafeInteger(answer)) return answer > 0;
      return isValidHouseholdCounts(answer);
    }
    return validAnswers[index].includes(answer);
  }) && progress.currentQuestion <= progress.answers.length;
}

function loadSavedProgress() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const progress = JSON.parse(stored);
    if (!isValidProgress(progress)) {
      removeSavedProgress();
      setStorageStatus("\u4fdd\u5b58\u30c7\u30fc\u30bf\u3092\u8aad\u307f\u53d6\u308c\u307e\u305b\u3093\u3067\u3057\u305f\u3002\u65b0\u3057\u304f\u59cb\u3081\u3066\u304f\u3060\u3055\u3044\u3002");
      return null;
    }
    if (typeof progress.completed !== "boolean") {
      progress.completed = progress.answers.length === QUESTIONS.length;
    }
    progress.answers = progress.answers.map((answer, index) =>
      index === 1 && typeof answer === "number"
        ? { adult: answer, child: 0, senior: 0, baby: 0 }
        : answer);
    return progress;
  } catch {
    setStorageStatus("\u4fdd\u5b58\u3057\u305f\u5185\u5bb9\u3092\u8aad\u307f\u8fbc\u3081\u307e\u305b\u3093\u3067\u3057\u305f\u3002\u65b0\u3057\u304f\u59cb\u3081\u3066\u304f\u3060\u3055\u3044\u3002");
    return null;
  }
}

function writeSavedProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

function removeSavedProgress() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

function getHouseholdCounts(answer = answers[1]) {
  if (typeof answer === "number") {
    return { adult: answer, child: 0, senior: 0, baby: 0 };
  }
  if (!answer) return { adult: 0, child: 0, senior: 0, baby: 0 };
  return Object.fromEntries(HOUSEHOLD_TYPES.map(({ id }) => [id, answer[id]]));
}

function getHouseholdSize() {
  return Object.values(getHouseholdCounts()).reduce((total, count) => total + count, 0);
}

function getHouseholdComposition() {
  const counts = getHouseholdCounts();
  return HOUSEHOLD_TYPES
    .filter(({ id }) => counts[id] > 0)
    .map(({ id, label }) => `${label}${counts[id]}\u4eba`)
    .join("\u30fb");
}
