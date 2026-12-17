const PRODUCT_LIST = [
  { id: "water_2l", name: "水 2L×6本", spec: "1ケース / 合計12L", price: 505, category: "水・食料", color: "#56b9d1", kind: "bottle", litres: 12 },
  { id: "water_500ml", name: "水 500mL×24本", spec: "1ケース / 合計12L", price: 1010, category: "水・食料", color: "#58c3e3", kind: "bottle", litres: 12 },
  { id: "pack_rice", name: "パックご飯", spec: "5食パック", price: 730, category: "水・食料", color: "#efe2bc", kind: "box", trap: true },
  { id: "retort_curry", name: "レトルトカレー", spec: "1袋 / 1食分", price: 100, category: "水・食料", color: "#d67a42", kind: "pouch", meals: 1 },
  { id: "canned_food", name: "缶詰 4缶セット", spec: "1セット / 4食分", price: 700, category: "水・食料", color: "#81ba64", kind: "can", meals: 4 },
  { id: "cup_noodles", name: "カップ麺", spec: "1個 / 1食分", price: 130, category: "水・食料", color: "#ed9950", kind: "cup", trap: true },
  { id: "bread_snack", name: "パン・お菓子", spec: "1袋 / 2食分の目安", price: 200, category: "水・食料", color: "#d2a65e", kind: "bread", meals: 2 },
  { id: "portable_toilet", name: "携帯トイレ", spec: "1回分", price: 150, category: "生活・衛生", color: "#9bb6d0", kind: "pack" },
  { id: "wet_wipes", name: "ウェットティッシュ", spec: "1パック", price: 160, category: "生活・衛生", color: "#75c4bb", kind: "pack" },
  { id: "led_light", name: "LED懐中電灯", spec: "1本 / 電池別売", price: 1078, category: "明かり・電源", color: "#e5c958", kind: "light" },
  { id: "batteries", name: "乾電池", spec: "1パック", price: 300, category: "明かり・電源", color: "#bd8c55", kind: "battery" },
  { id: "mobile_battery", name: "モバイルバッテリー", spec: "1台", price: 3000, category: "明かり・電源", color: "#8197b8", kind: "battery" },
  { id: "diapers", name: "紙おむつ", spec: "1パック", price: 1500, category: "家族・ペット", color: "#d9b2c1", kind: "pack" },
  { id: "baby_milk", name: "液体ミルク", spec: "1本", price: 1300, category: "家族・ペット", color: "#e9c977", kind: "bottle" },
  { id: "pet_food", name: "ペットフード", spec: "1パック", price: 1000, category: "家族・ペット", color: "#bd9b63", kind: "can" },
  { id: "pet_sheets", name: "ペットシーツ", spec: "1パック", price: 900, category: "家族・ペット", color: "#a7bfd1", kind: "pack" },
];

const AISLES = [...new Set(PRODUCT_LIST.map((item) => item.category))];
const TRAP_PRODUCT_IDS = new Set(["pack_rice", "cup_noodles"]);
const FLASH_SALE_PRODUCT_IDS = new Set(["retort_curry", "portable_toilet"]);
const SHOPPING_DURATION_SECONDS = 60;
const MAX_FAMILY_HP = 100;
const MAX_PRODUCT_QUANTITY = 30;
const INITIAL_PROGRESS = loadSavedProgress();
let savedProgress = INITIAL_PROGRESS;
const answers = savedProgress ? savedProgress.answers : [];
const householdCounts = answers.length ? getHouseholdCounts(answers[1]) : { adult: 0, child: 0, senior: 0, baby: 0 };
const householdSize = Object.values(householdCounts).reduce((sum, count) => sum + count, 0);
const householdHasBaby = householdCounts.baby > 0;
const householdHasPet = answers[2] === "yes";
const householdApartment = answers[3] === "apartment";
const budget = 2500
  + householdSize * 1500
  + (householdHasBaby ? 3000 : 0)
  + (householdHasPet ? 1500 : 0)
  + (householdApartment ? 500 : 0);
const cart = Object.create(null);
const discountedQuantities = Object.create(null);
let soundEnabled = false;
let audioContext = null;
let toastTimeout = 0;
let challengeStarted = false;
let activeAisle = AISLES[0];
const visitedAisles = new Set([AISLES[0]]);
let shoppingDeadline = 0;
let shoppingTimerInterval = 0;
let autoCheckoutTimeout = 0;
let flashSaleEndsAt = 0;
let breakingBannerTimeout = 0;
let water2lRushLimit = Infinity;
let saleAnnouncementShown = false;
let waterRushAnnouncementShown = false;
let urgentTimerWarningShown = false;
let familyHp = MAX_FAMILY_HP;
let survivalEvents = [];
let currentSurvivalEvent = 0;
const eventConsumed = { waterLitres: 0, products: Object.create(null) };
let eventPenalty = 0;
let eventHistory = [];

const shopGrid = document.querySelector("#shop-grid");
const gameStatus = document.querySelector("#game-status");
const cartDrawerOverlay = document.querySelector("#cart-drawer-overlay");
const skipModalOverlay = document.querySelector("#skip-modal-overlay");
const eventOverlay = document.querySelector("#event-overlay");
const storyOverlay = document.querySelector("#story-overlay");
const storyStageVisual = document.querySelector("#story-stage-visual");
const storyStageLabel = document.querySelector("#story-stage-label");
const storyCopy = document.querySelector("#story-copy");
const storyStageTag = document.querySelector("#game-stage-tag");
const eventStageHost = document.querySelector("#event-stage-host");
const breakingBanner = document.querySelector("#breaking-banner");
const breakingMessage = document.querySelector("#breaking-message");
const THREE_MODULE_URL = "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";
const prefersReducedMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
let storyScene = null;
let storySceneLoad = null;
let storySceneMode = "market";

function createStoryDiorama(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#9bb7b5");
  const camera = new THREE.OrthographicCamera(-7, 7, 4.2, -4.2, 0.1, 80);
  camera.position.set(9, 10, 12);
  camera.lookAt(0, 0.5, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor("#9bb7b5");
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.domElement.setAttribute("role", "presentation");
  renderer.domElement.style.imageRendering = "pixelated";
  storyStageVisual.append(renderer.domElement);

  const hemisphere = new THREE.HemisphereLight("#fff5d5", "#596257", 2.2);
  scene.add(hemisphere);
  const sunlight = new THREE.DirectionalLight("#fff0c1", 2.6);
  sunlight.position.set(-5, 10, 7);
  scene.add(sunlight);
  const emergencyLight = new THREE.PointLight("#ff9a61", 0, 8);
  emergencyLight.position.set(1, 2.8, -1.5);
  scene.add(emergencyLight);

  const material = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  const materials = {
    floor: material("#a88d66"),
    floorAlt: material("#b69a70"),
    wall: material("#819295"),
    shelf: material("#5c493c"),
    shelfEdge: material("#c8a265"),
    green: material("#4e985d"),
    leaf: material("#a7d765"),
    cream: material("#f1e7c7"),
    red: material("#d36d59"),
    blue: material("#65a9bd"),
    yellow: material("#e7bd51"),
    skin: material("#efc28f"),
    hair: material("#493a35"),
    grayHair: material("#aeb6b0"),
    clothes: [material("#698cba"), material("#c66f5c"), material("#7caa6b"), material("#d2a956"), material("#9476a8")],
    pet: material("#d3a56a"),
    bag: material("#dfb95d"),
    careKit: material("#e6e9d8"),
    babyBlanket: material("#a8c9db"),
    dark: material("#344047"),
  };
  const addBox = (parent, x, y, z, width, height, depth, boxMaterial) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), boxMaterial);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  addBox(scene, 0, -0.22, 0, 11, 0.35, 10, materials.dark);
  for (let x = -5; x < 5; x += 1) {
    for (let z = -4.5; z < 5; z += 1) {
      addBox(scene, x + 0.5, -0.02, z + 0.5, 0.96, 0.08, 0.96,
        (Math.round(x + z) % 2 === 0) ? materials.floor : materials.floorAlt);
    }
  }
  addBox(scene, 0, 1.25, -4.35, 9.2, 2.5, 0.3, materials.wall);
  addBox(scene, 0, 2.05, -4.13, 3.1, 0.75, 0.18, materials.green);
  addBox(scene, 0, 2.05, -4.01, 2.6, 0.12, 0.08, materials.cream);

  for (const x of [-3.65, 3.65]) {
    addBox(scene, x, 0.95, -0.35, 1.15, 1.9, 4.25, materials.shelf);
    for (const y of [0.42, 1.12, 1.78]) {
      addBox(scene, x, y, -0.35, 1.3, 0.12, 4.45, materials.shelfEdge);
      for (let z = -1.85; z <= 1.25; z += 0.72) {
        const colors = [materials.red, materials.yellow, materials.blue, materials.green];
        const packageColor = colors[Math.abs(Math.round(z * 4 + x)) % colors.length];
        addBox(scene, x + (x < 0 ? 0.13 : -0.13), y + 0.2, z, 0.34, 0.36, 0.38, packageColor);
      }
    }
  }

  const characters = new THREE.Group();
  scene.add(characters);
  const makePerson = (x, z, role, shirt, props = {}) => {
    const person = new THREE.Group();
    person.position.set(x, 0.12, z);
    const scale = role === "child" ? 0.78 : role === "senior" ? 0.9 : role === "baby" ? 0.48 : 1;
    person.scale.setScalar(scale);
    characters.add(person);
    if (role === "baby") {
      addBox(person, 0, 0.48, 0, 0.62, 0.34, 0.42, materials.babyBlanket);
      const babyHead = new THREE.Mesh(new THREE.SphereGeometry(0.25, 4, 3), materials.skin);
      babyHead.position.set(0, 0.78, 0.08);
      person.add(babyHead);
      addBox(person, 0, 0.93, 0.03, 0.38, 0.1, 0.34, materials.cream);
      return person;
    }
    addBox(person, 0, 0.58, 0, 0.54, 0.68, 0.34, shirt);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.48), materials.skin);
    head.position.set(0, 1.16, 0);
    person.add(head);
    addBox(person, 0, 1.38, -0.01, 0.56, 0.18, 0.5, role === "senior" ? materials.grayHair : materials.hair);
    addBox(person, -0.16, 0.12, 0, 0.18, 0.35, 0.2, materials.dark);
    addBox(person, 0.16, 0.12, 0, 0.18, 0.35, 0.2, materials.dark);
    if (props.backpack) {
      addBox(person, 0, 0.72, -0.27, 0.38, 0.48, 0.18, materials.bag);
      addBox(person, 0, 0.72, -0.37, 0.2, 0.08, 0.04, materials.cream);
    }
    if (props.careKit) {
      addBox(person, 0.32, 0.62, 0.02, 0.22, 0.2, 0.2, materials.careKit);
      addBox(person, 0.32, 0.62, 0.14, 0.05, 0.16, 0.03, materials.red);
      addBox(person, 0.32, 0.62, 0.14, 0.15, 0.05, 0.03, materials.red);
    }
    if (role === "senior") {
      addBox(person, 0.34, 0.45, 0.12, 0.05, 0.78, 0.05, materials.yellow);
      addBox(person, 0.34, 0.84, 0.12, 0.18, 0.05, 0.05, materials.yellow);
    }
    return person;
  };
  const seedling = new THREE.Group();
  seedling.position.set(0, 0.12, 1.25);
  characters.add(seedling);
  addBox(seedling, 0, 0.55, 0, 0.55, 0.68, 0.38, materials.green);
  const seedHead = new THREE.Mesh(new THREE.SphereGeometry(0.34, 4, 3), materials.skin);
  seedHead.position.set(0, 1.15, 0);
  seedling.add(seedHead);
  addBox(seedling, 0, 1.38, -0.02, 0.62, 0.16, 0.48, materials.hair);
  const leafLeft = new THREE.Mesh(new THREE.SphereGeometry(0.18, 4, 3), materials.leaf);
  leafLeft.position.set(-0.2, 1.55, 0);
  leafLeft.scale.set(1.2, 0.5, 0.45);
  seedling.add(leafLeft);
  const leafRight = leafLeft.clone();
  leafRight.position.x = 0.2;
  seedling.add(leafRight);
  const partyRoles = getHouseholdPartyRoles();
  const visibleMembers = partyRoles.length;
  for (let index = 0; index < visibleMembers; index += 1) {
    const x = (index - (visibleMembers - 1) / 2) * 0.72;
    makePerson(x, 2.8 + (index % 2) * 0.18, partyRoles[index], materials.clothes[index], {
      backpack: answers[0] === "yes" && index === 0,
      careKit: answers[4] === "yes" && index === 0,
    });
  }
  if (answers[0] !== "yes" || partyRoles.every((role) => role === "baby")) {
    addBox(scene, -2.35, 0.25, 2.45, 0.42, 0.5, 0.22, materials.bag);
    addBox(scene, -2.35, 0.53, 2.45, 0.18, 0.08, 0.05, materials.cream);
  }
  if (answers[4] === "yes") {
    addBox(scene, 0, 0.18, 3.75, 0.42, 0.3, 0.25, materials.careKit);
    addBox(scene, 0, 0.18, 3.9, 0.06, 0.2, 0.04, materials.red);
    addBox(scene, 0, 0.18, 3.9, 0.18, 0.06, 0.04, materials.red);
  }
  if (householdHasPet) {
    const pet = new THREE.Group();
    pet.position.set(2.15, 0.12, 2.75);
    characters.add(pet);
    addBox(pet, 0, 0.25, 0, 0.64, 0.38, 0.42, materials.pet);
    addBox(pet, 0.22, 0.57, 0.1, 0.36, 0.32, 0.34, materials.pet);
    addBox(pet, 0.25, 0.69, 0.25, 0.08, 0.08, 0.05, materials.dark);
  }

  let mode = "market";
  const resize = () => {
    const bounds = storyStageVisual.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const aspect = bounds.width / bounds.height;
    const halfHeight = 4.2;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(Math.round(bounds.width), Math.round(bounds.height), false);
    renderer.render(scene, camera);
  };
  const renderFrame = (time = 0) => {
    const seconds = time / 1000;
    if (!prefersReducedMotion) {
      seedling.position.y = 0.12 + Math.sin(seconds * 2.4) * 0.06;
      if (mode === "quake") {
        camera.position.x = 9 + Math.sin(seconds * 28) * 0.1;
        camera.position.z = 12 + Math.cos(seconds * 31) * 0.1;
        emergencyLight.intensity = 0.35 + (Math.sin(seconds * 17) > 0.4 ? 1.6 : 0);
      } else {
        camera.position.x = 9 + Math.sin(seconds * 0.45) * 0.12;
        camera.position.z = 12;
        emergencyLight.intensity = 0;
      }
      camera.lookAt(0, 0.5, 0);
    }
    renderer.render(scene, camera);
  };
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  if (observer) observer.observe(storyStageVisual);
  else window.addEventListener("resize", resize);
  resize();

  return {
    setMode(nextMode) {
      mode = nextMode;
      const isQuake = nextMode === "quake";
      scene.background.set(isQuake ? "#222d3b" : "#9bb7b5");
      sunlight.intensity = isQuake ? 0.45 : 2.6;
      hemisphere.intensity = isQuake ? 0.55 : 2.2;
      if (prefersReducedMotion) renderFrame();
      else renderer.setAnimationLoop(renderFrame);
    },
    pause() {
      renderer.setAnimationLoop(null);
      renderFrame();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      if (observer) observer.disconnect();
      else window.removeEventListener("resize", resize);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

function loadStoryScene() {
  if (storySceneLoad) return storySceneLoad;
  storySceneLoad = import(THREE_MODULE_URL)
    .then((THREE) => {
      storyScene = createStoryDiorama(THREE);
      storyScene.setMode(storySceneMode);
      storyStageVisual.querySelector(".story-stage-fallback").hidden = true;
      if (storySceneMode === "market" && storyOverlay.hidden) storyScene.pause();
    })
    .catch((error) => {
      const fallback = storyStageVisual.querySelector(".story-stage-fallback");
      fallback.hidden = false;
      storyStageLabel.textContent = "PROLOGUE · テキストストーリー";
      console.warn("Three.jsのストーリー演出を読み込めません。テキスト表示で続行します。", error);
    });
  return storySceneLoad;
}

function setStorySceneMode(mode) {
  storySceneMode = mode;
  if (storyScene) storyScene.setMode(mode);
}

function getFamilyStoryLabel() {
  return Object.entries(householdCounts)
    .filter(([, count]) => count > 0)
    .map(([type, count]) => `${HOUSEHOLD_TYPES.find((entry) => entry.id === type).label}${count}人`)
    .join("・");
}

function getHouseholdPartyRoles() {
  const roleCounts = [
    ["adult", householdCounts.adult],
    ["child", householdCounts.child],
    ["senior", householdCounts.senior],
    ["baby", householdCounts.baby],
  ];
  const roles = roleCounts.filter(([, count]) => count > 0).map(([role]) => role);
  while (roles.length < Math.min(householdSize, 5)) {
    const remaining = roleCounts
      .map(([role, count]) => ({ role, remaining: count - roles.filter((member) => member === role).length }))
      .filter((entry) => entry.remaining > 0)
      .sort((left, right) => right.remaining - left.remaining);
    if (!remaining.length) break;
    roles.push(remaining[0].role);
  }
  return roles;
}

function getPersonalizedStory() {
  const story = [`${getFamilyStoryLabel()}で、にいぞスーパーへ。`];
  story.push(answers[0] === "yes"
    ? "おうちには防災リュックがあるね。中身のことも思い出してみよう。"
    : "防災リュックはこれから。まずは家族のための備えを探そう。");
  story.push(householdHasPet
    ? "大切なペットのごはんやトイレ用品も忘れずに。"
    : "たねちゃんと、みんなに必要なものを見つけよう。");
  story.push(householdApartment
    ? "マンションの断水にそなえて、トイレの備えも気になるね。"
    : "おうちで過ごすときの停電や衛生用品も考えてみよう。");
  if (answers[4] === "yes") story.push("薬やケア用品は、使う人ごとにおうちで確認しよう。");
  return story.join(" ");
}

function getPersonalizedTip() {
  if (activeAisle === "水・食料") return "火や水が使えない日もあるよ。家族がそのまま食べられるものって何だろう？";
  if (activeAisle === "生活・衛生") {
    return householdApartment
      ? "マンションで断水すると、いつものトイレが大変！水を流さず使える方法も考えてみよう。"
      : "水が出ない日も、手や体を清潔にできると安心だね。";
  }
  if (activeAisle === "明かり・電源") {
    return getCartQuantity("led_light") > 0 && getCartQuantity("batteries") === 0
      ? "停電の夜、懐中電灯だけだと光らないかも？電源のことも考えてみよう。"
      : "停電の夜に、家族みんなが安全に過ごすには何が必要かな？";
  }
  if (householdHasBaby) return "赤ちゃんがいつも通り過ごせるように、必要なものを考えてみよう。";
  if (householdHasPet) return "避難先でもペットが困らないよう、何を持っていくといいかな？";
  if (answers[4] === "yes") return "薬やケア用品は人によって違うね。家にあるものも確認しよう。";
  if (answers[0] === "no") return "防災リュックの中身も、あとで家族と相談してみよう。";
  return "家族の顔を思い浮かべて、必要そうなものを探してみよう。";
}

function setTanegirlExpression(expression) {
  const sprite = document.querySelector(".tanegirl-sprite");
  if (sprite) sprite.dataset.expression = expression;
}

function openStory() {
  storyCopy.textContent = getPersonalizedStory();
  storyOverlay.hidden = false;
  document.body.classList.add("story-open");
  loadStoryScene();
  document.querySelector("#story-start-button").focus();
}

function closeStory() {
  storyOverlay.hidden = true;
  document.body.classList.remove("story-open");
  storyStageTag.innerHTML = '<span class="pixel-dot"></span>STAGE 02 / 04 · かいもの';
  document.querySelector("#guide-message").textContent = getPersonalizedTip();
  setTanegirlExpression("normal");
  startShoppingTimer();
  if (storyScene) storyScene.pause();
  document.querySelector('#shop-grid [data-change-quantity="1"]')?.focus();
}

function isGameReady(progress) {
  return Boolean(progress
    && progress.completed === true
    && Array.isArray(progress.answers)
    && progress.answers.length === QUESTIONS.length
    && isValidHouseholdCounts(getHouseholdCounts(progress.answers[1])));
}

function formatYen(value) {
  return `¥${Math.max(0, Math.round(value)).toLocaleString("ja-JP")}`;
}

function getCartQuantity(id) {
  return cart[id] || 0;
}

function getDisplayedUnitPrice(item) {
  return flashSaleEndsAt > Date.now() && FLASH_SALE_PRODUCT_IDS.has(item.id)
    ? Math.floor(item.price / 2)
    : item.price;
}

function getCartLineTotal(item) {
  const quantity = getCartQuantity(item.id);
  const discountedQuantity = Math.min(quantity, discountedQuantities[item.id] || 0);
  return item.price * quantity - Math.ceil(item.price / 2) * discountedQuantity;
}

function getCartTotal() {
  return PRODUCT_LIST.reduce((total, item) => total + getCartLineTotal(item), 0);
}

function getCartCount() {
  return PRODUCT_LIST.reduce((total, item) => total + getCartQuantity(item.id), 0);
}

function getReserveTarget() {
  return Math.ceil(householdSize * 9 * 1.1);
}

function getProductQuantityLimit(item) {
  const reserveTarget = getReserveTarget();
  const requiredQuantity = item.litres
    ? Math.ceil(reserveTarget / item.litres)
    : item.meals
      ? Math.ceil(reserveTarget / item.meals)
      : MAX_PRODUCT_QUANTITY;
  return Math.max(MAX_PRODUCT_QUANTITY, requiredQuantity);
}

function getExpectedSolution() {
  const quantities = {
    water_2l: Math.ceil(getReserveTarget() / 12),
    retort_curry: getReserveTarget(),
    led_light: 1,
    batteries: 1,
    wet_wipes: 1,
    ...(householdApartment ? { portable_toilet: 3 } : {}),
    ...(householdHasBaby ? { diapers: 1, baby_milk: 1 } : {}),
    ...(householdHasPet ? { pet_food: 1, pet_sheets: 1 } : {}),
  };
  return PRODUCT_LIST.filter((item) => quantities[item.id] > 0)
    .map((item) => ({ item, quantity: quantities[item.id], total: item.price * quantities[item.id] }));
}

function renderExpectedSolution() {
  const solution = getExpectedSolution();
  const total = solution.reduce((sum, entry) => sum + entry.total, 0);
  const thirdDayChoice = householdHasBaby
    ? "赤ちゃんのおむつを替える"
    : householdHasPet
      ? "ペットにごはんをあげる"
      : answers[4] === "yes"
        ? "家にある薬・ケア用品を確認する"
        : "飲み水を1人1L使う";
  const items = document.querySelector("#expected-solution-items");
  items.replaceChildren(...solution.map(({ item, quantity, total: itemTotal }) => {
    const line = document.createElement("li");
    line.textContent = `${item.name} × ${quantity}：${formatYen(itemTotal)}`;
    return line;
  }));
  document.querySelector("#expected-solution-total").textContent =
    `合計 ${formatYen(total)} ／ のこり ${formatYen(budget - total)}`;
  document.querySelector("#expected-solution-events").textContent =
    `災害時：1日目は懐中電灯と乾電池、2日目はウェットティッシュ、3日目は「${thirdDayChoice}」を選ぶ。`;
}

function spriteFor(item) {
  const color = item.color;
  const drawings = {
    bottle: `<rect x="13" y="3" width="6" height="4" fill="#e1d79c"/><rect x="11" y="7" width="10" height="4" fill="${color}"/><rect x="9" y="10" width="14" height="18" fill="${color}" stroke="#26364a" stroke-width="2"/><rect x="11" y="16" width="10" height="6" fill="#f3edcf"/><rect x="13" y="18" width="6" height="2" fill="#73b9ca"/>`,
    box: `<rect x="7" y="8" width="18" height="18" fill="${color}" stroke="#26364a" stroke-width="2"/><rect x="9" y="4" width="14" height="5" fill="#d2bd84" stroke="#26364a" stroke-width="2"/><rect x="10" y="13" width="12" height="7" fill="#fff3d4"/><rect x="13" y="15" width="6" height="3" fill="#d78a4f"/>`,
    pouch: `<path d="M10 5h12l-1 4 3 18H8l3-18z" fill="${color}" stroke="#26364a" stroke-width="2"/><rect x="12" y="13" width="8" height="7" fill="#ffe4a0"/><rect x="14" y="15" width="4" height="3" fill="#99503a"/>`,
    can: `<rect x="7" y="8" width="18" height="18" fill="${color}" stroke="#26364a" stroke-width="2"/><rect x="8" y="5" width="16" height="4" fill="#d7dbe0" stroke="#26364a" stroke-width="2"/><rect x="10" y="13" width="12" height="8" fill="#f6e5bb"/><rect x="14" y="15" width="4" height="4" fill="#a55642"/>`,
    cup: `<path d="M9 8h14l-2 19H11z" fill="${color}" stroke="#26364a" stroke-width="2"/><path d="M7 7h18l-2 4H9z" fill="#f0d969" stroke="#26364a" stroke-width="2"/><rect x="13" y="15" width="6" height="3" fill="#fff0ca"/>`,
    bread: `<rect x="7" y="13" width="18" height="13" fill="${color}" stroke="#26364a" stroke-width="2"/><path d="M8 13c0-6 4-9 8-7 4-3 9 1 9 7z" fill="#e5c67f" stroke="#26364a" stroke-width="2"/><rect x="13" y="16" width="6" height="5" fill="#f2dfa9"/>`,
    pack: `<rect x="7" y="7" width="18" height="20" fill="${color}" stroke="#26364a" stroke-width="2"/><rect x="10" y="11" width="12" height="3" fill="#f3edcf"/><rect x="10" y="17" width="12" height="2" fill="#e4d8b8"/><rect x="10" y="21" width="8" height="2" fill="#e4d8b8"/>`,
    light: `<rect x="12" y="6" width="8" height="7" fill="#f5e789" stroke="#26364a" stroke-width="2"/><rect x="13" y="13" width="6" height="13" fill="${color}" stroke="#26364a" stroke-width="2"/><rect x="12" y="25" width="8" height="4" fill="#d9e2dd"/><rect x="14" y="17" width="4" height="5" fill="#fff4b1"/>`,
    battery: `<rect x="8" y="9" width="7" height="18" fill="${color}" stroke="#26364a" stroke-width="2"/><rect x="18" y="9" width="7" height="18" fill="${color}" stroke="#26364a" stroke-width="2"/><rect x="10" y="6" width="3" height="3" fill="#d6dbe2"/><rect x="20" y="6" width="3" height="3" fill="#d6dbe2"/><rect x="10" y="14" width="3" height="7" fill="#f7e28e"/><rect x="20" y="14" width="3" height="7" fill="#f7e28e"/>`,
  };
  return `<svg viewBox="0 0 32 32" role="img" aria-label="${item.name}" shape-rendering="crispEdges"><rect x="4" y="27" width="24" height="2" fill="#111a2b" opacity=".55"/>${drawings[item.kind] || drawings.pack}</svg>`;
}

function renderShop() {
  const aisleNumber = AISLES.indexOf(activeAisle) + 1;
  document.querySelector("#shop-title").textContent = activeAisle;
  document.querySelector("#active-aisle-kicker").textContent = `売り場 ${aisleNumber} / ${AISLES.length}`;
  document.querySelector("#scene-aisle-name").textContent = activeAisle;
  document.querySelector("#scene-player").style.left = `${20 + (aisleNumber - 1) * 20}%`;
  shopGrid.innerHTML = `
    <section class="shop-category" aria-label="${activeAisle}">
      <h2 class="category-label"><span class="pixel-dot"></span>${activeAisle}</h2>
      <div class="category-products">
        ${PRODUCT_LIST.filter((item) => item.category === activeAisle).map((item) => `
          <article class="product-card" data-product-card="${item.id}">
            <div class="product-art">${spriteFor(item)}</div>
            <h3 class="product-name">${item.name}</h3>
            <p class="product-spec">${item.spec}</p>
            <div class="price-rail" aria-label="${item.name} 税込${item.price}円 ${item.spec}">
              <div class="price-rail-top"><strong class="price-amount">${formatYen(getDisplayedUnitPrice(item))}</strong><span class="price-tax">税込 / 1点</span></div>
              <span class="price-spec">${item.spec}</span>
              <p class="price-stock-note" data-stock-note="${item.id}"></p>
              <div class="product-quantity">
                <button class="quantity-button" type="button" data-change-quantity="-1" data-product-id="${item.id}" aria-label="${item.name}を1点へらす" ${getCartQuantity(item.id) === 0 ? "disabled" : ""}>−</button>
                <span class="quantity-value" data-product-quantity="${item.id}" aria-live="polite">${getCartQuantity(item.id)}</span>
                <button class="quantity-button" type="button" data-change-quantity="1" data-product-id="${item.id}" aria-label="${item.name}を1点ふやす" ${canIncreaseQuantity(item) ? "" : "disabled"}>＋</button>
              </div>
              ${item.litres || item.meals ? `<button class="reserve-quantity-button" type="button" data-add-reserve="${item.id}" ${getReserveQuantityToAdd(item) === 0 ? "disabled" : ""}>不足分をまとめて追加</button>` : ""}
            </div>
          </article>
        `).join("")}
      </div>
    </section>
  `;
  renderAisles();
}

function renderAisles() {
  const host = document.querySelector("#aisle-buttons");
  if (!host) return;
  const aisleIcons = {
    "水・食料": "💧",
    "生活・衛生": "🧻",
    "明かり・電源": "🔦",
    "家族・ペット": "👶",
  };
  host.innerHTML = AISLES.map((aisle, index) => {
    const visited = visitedAisles.has(aisle);
    const current = aisle === activeAisle;
    return `<button class="aisle-button${visited ? " is-visited" : ""}" type="button" data-aisle="${aisle}" aria-current="${current ? "location" : "false"}" ${challengeStarted ? "disabled" : ""}>
      <span class="aisle-button-label"><span class="aisle-button-icon" aria-hidden="true">${aisleIcons[aisle]}</span>${aisle}</span><small>${current ? "いまここ" : visited ? "見たよ" : "売り場へ移動"}</small>
    </button>`;
  }).join("");
  document.querySelector("#aisle-progress").textContent = `${visitedAisles.size} / ${AISLES.length} 売り場を見た`;
}

function moveToAisle(aisle) {
  if (challengeStarted || !AISLES.includes(aisle)) return;
  activeAisle = aisle;
  visitedAisles.add(aisle);
  renderShop();
  updateCart();
  document.querySelector("#guide-message").textContent = `${aisle}の売り場に来たよ。${getPersonalizedTip()}`;
  setTanegirlExpression("normal");
  document.querySelector("#aisle-buttons [aria-current='location']")?.focus();
}

function renderCartList(target) {
  const selected = PRODUCT_LIST.filter((item) => getCartQuantity(item.id) > 0);
  if (!selected.length) {
    target.innerHTML = '<p class="empty-cart">カゴはまだ空っぽだよ</p>';
    return;
  }
  target.innerHTML = selected.map((item) => `
    <div class="cart-line">
      <span class="cart-line-name">${item.name}</span>
      <strong class="cart-line-price">${formatYen(getCartLineTotal(item))}</strong>
      <div class="cart-line-controls">
        <button type="button" data-change-quantity="-1" data-product-id="${item.id}" aria-label="${item.name}を1点へらす">−</button>
        <span>${getCartQuantity(item.id)}</span>
        <button type="button" data-change-quantity="1" data-product-id="${item.id}" aria-label="${item.name}を1点ふやす" ${canIncreaseQuantity(item) ? "" : "disabled"}>＋</button>
      </div>
    </div>
  `).join("");
}

function canIncreaseQuantity(item) {
  return getCartQuantity(item.id) < getProductQuantityLimit(item)
    && (item.id !== "water_2l" || getCartQuantity(item.id) < water2lRushLimit)
    && getCartTotal() + getDisplayedUnitPrice(item) <= budget;
}

function getReserveQuantityToAdd(item) {
  const reserveTarget = getReserveTarget();
  const currentSupply = item.litres
    ? PRODUCT_LIST.filter((product) => product.litres)
      .reduce((total, product) => total + getCartQuantity(product.id) * product.litres, 0)
    : PRODUCT_LIST.filter((product) => product.meals)
      .reduce((total, product) => total + getCartQuantity(product.id) * product.meals, 0);
  return Math.ceil(Math.max(0, reserveTarget - currentSupply) / (item.litres || item.meals));
}

function updateWallet() {
  const spent = getCartTotal();
  const remaining = Math.max(0, budget - spent);
  document.querySelectorAll("[data-wallet-total]").forEach((node) => { node.textContent = formatYen(budget); });
  document.querySelectorAll("[data-wallet-spent]").forEach((node) => { node.textContent = formatYen(spent); });
  document.querySelectorAll("[data-wallet-remaining]").forEach((node) => { node.textContent = formatYen(remaining); });
  document.querySelectorAll("[data-wallet-progress]").forEach((node) => { node.style.width = `${Math.min(100, (spent / budget) * 100)}%`; });
  const note = document.querySelector("#family-budget-note");
  if (note) {
    const householdParts = Object.entries(householdCounts)
      .filter(([, count]) => count > 0)
      .map(([type, count]) => `${HOUSEHOLD_TYPES.find((entry) => entry.id === type).label}${count}人`);
    const extras = [
      householdHasBaby && "赤ちゃん +3,000円",
      householdHasPet && "ペット +1,500円",
      householdApartment && "集合住宅 +500円",
    ].filter(Boolean);
    note.textContent = `${householdParts.join("・")} / 基本2,500円 + 人数×1,500円${extras.length ? ` + ${extras.join(" + ")}` : ""}`;
  }
}

function updateCart() {
  const total = getCartTotal();
  const count = getCartCount();
  renderCartList(document.querySelector("#cart-list"));
  renderCartList(document.querySelector("#drawer-cart-list"));
  document.querySelector("#cart-total").textContent = formatYen(total);
  document.querySelector("#drawer-cart-total").textContent = formatYen(total);
  document.querySelector("#cart-count").textContent = count;
  document.querySelector("#mobile-cart-count").textContent = count;
  document.querySelector("#mobile-cart-total").textContent = formatYen(total);
  updateWallet();
  for (const item of PRODUCT_LIST) {
    const quantity = getCartQuantity(item.id);
    const quantityLabel = document.querySelector(`[data-product-quantity="${item.id}"]`);
    if (quantityLabel) quantityLabel.textContent = quantity;
    const card = document.querySelector(`[data-product-card="${item.id}"]`);
    const minus = card?.querySelector('[data-change-quantity="-1"]');
    const plus = card?.querySelector('[data-change-quantity="1"]');
    if (minus) minus.disabled = quantity === 0;
    if (plus) plus.disabled = !canIncreaseQuantity(item);
    const reserveButton = card?.querySelector("[data-add-reserve]");
    if (reserveButton) reserveButton.disabled = getReserveQuantityToAdd(item) === 0;
    const stockNote = card?.querySelector(`[data-stock-note="${item.id}"]`);
    if (stockNote && item.id === "water_2l" && Number.isFinite(water2lRushLimit)) {
      stockNote.textContent = `在庫残り ${Math.max(0, water2lRushLimit - quantity)}ケース`;
    }
  }
  updateProductPrices();
}

function showToast(message) {
  let toast = document.querySelector(".game-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "game-toast";
    toast.setAttribute("role", "status");
    document.body.append(toast);
  }
  toast.textContent = message;
  gameStatus.textContent = message;
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.remove(), 2200);
}

function updateProductPrices() {
  for (const item of PRODUCT_LIST) {
    const card = document.querySelector(`[data-product-card="${item.id}"]`);
    const rail = card?.querySelector(".price-rail");
    if (!rail) continue;
    const onSale = flashSaleEndsAt > Date.now() && FLASH_SALE_PRODUCT_IDS.has(item.id);
    rail.classList.toggle("is-sale", onSale);
    rail.querySelector(".price-amount").textContent = formatYen(getDisplayedUnitPrice(item));
    rail.querySelector(".price-tax").textContent = onSale ? "タイムセール / 1点" : "税込 / 1点";
    rail.setAttribute("aria-label", `${item.name} 税込${getDisplayedUnitPrice(item)}円 ${item.spec}${onSale ? " 10秒タイムセール" : ""}`);
  }
}

function showBreakingBanner(message, type, duration) {
  window.clearTimeout(breakingBannerTimeout);
  breakingBanner.classList.toggle("is-sale", type === "sale");
  breakingMessage.textContent = message;
  breakingBanner.hidden = false;
  if (duration) {
    breakingBannerTimeout = window.setTimeout(() => {
      breakingBanner.hidden = true;
    }, duration);
  }
}

function hideBreakingBanner() {
  window.clearTimeout(breakingBannerTimeout);
  breakingBanner.hidden = true;
}

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function startShoppingTimer() {
  if (shoppingDeadline || challengeStarted) return;
  shoppingDeadline = Date.now() + SHOPPING_DURATION_SECONDS * 1000;
  updateShoppingTimer();
  shoppingTimerInterval = window.setInterval(updateShoppingTimer, 200);
}

function triggerFlashSale() {
  flashSaleEndsAt = Date.now() + 10_000;
  showBreakingBanner("⚡ タイムセール発生！レトルトカレー・携帯トイレが10秒間、半額！", "sale", 10_000);
  setTanegirlExpression("smile");
  document.querySelector("#guide-message").textContent = "今だけお買い得みたい！本当に必要なものか、お財布と相談して選ぼう。";
  updateProductPrices();
  updateCart();
  sfx("sale");
}

function triggerWaterRush() {
  waterRushAnnouncementShown = true;
  const water = PRODUCT_LIST.find((item) => item.id === "water_2l");
  const requiredCases = Math.ceil(getReserveTarget() / water.litres);
  water2lRushLimit = Math.min(getProductQuantityLimit(water), Math.max(getCartQuantity(water.id) + 2, requiredCases));
  showBreakingBanner("⚠️ 駆け込み需要！飲料水（2L×6本）の在庫が少なくなってきたよ。", "alert", 5000);
  setTanegirlExpression("worried");
  document.querySelector("#guide-message").textContent = "お水が残り少なくなってきたよ。家族に必要な量と、ほかの備えのバランスを考えよう。";
  updateCart();
  sfx("alarm");
}

function updateShoppingTimer() {
  if (!shoppingDeadline || challengeStarted) return;
  const secondsRemaining = Math.max(0, Math.ceil((shoppingDeadline - Date.now()) / 1000));
  document.querySelectorAll("[data-shopping-timer]").forEach((timer) => {
    timer.textContent = formatCountdown(secondsRemaining);
    timer.closest(".shopping-timer")?.classList.toggle("is-urgent", secondsRemaining <= 15);
  });
  if (!saleAnnouncementShown && secondsRemaining <= 42) {
    saleAnnouncementShown = true;
    triggerFlashSale();
  }
  if (!waterRushAnnouncementShown && secondsRemaining <= 22) triggerWaterRush();
  if (flashSaleEndsAt && Date.now() >= flashSaleEndsAt) {
    flashSaleEndsAt = 0;
    updateProductPrices();
    updateCart();
  }
  if (!urgentTimerWarningShown && secondsRemaining <= 15) {
    urgentTimerWarningShown = true;
    setTanegirlExpression("worried");
    document.querySelector("#guide-message").textContent = "あと15秒！カゴの中を見て、レジへ進もう。";
    sfx("warning");
  }
  if (secondsRemaining === 0) {
    window.clearInterval(shoppingTimerInterval);
    shoppingTimerInterval = 0;
    showBreakingBanner("時間切れ！自動でレジへ進みます。", "alert", 1200);
    sfx("alarm");
    autoCheckoutTimeout = window.setTimeout(() => beginDisaster(false), 900);
  }
}

function animateIntoBasket(productId, source) {
  const target = window.innerWidth >= 1024
    ? document.querySelector(".cart-card")
    : document.querySelector("#open-cart-button");
  if (!source || !target) return;
  const start = source.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  const sprite = document.createElement("span");
  sprite.className = "fly-item";
  sprite.innerHTML = spriteFor(PRODUCT_LIST.find((item) => item.id === productId));
  sprite.style.left = `${start.left + start.width / 2 - 18}px`;
  sprite.style.top = `${start.top + start.height / 2 - 18}px`;
  sprite.style.setProperty("--fly-x", `${end.left + end.width / 2 - start.left - start.width / 2}px`);
  document.body.append(sprite);
  window.setTimeout(() => sprite.remove(), 650);
}

function changeQuantity(productId, delta, source) {
  const item = PRODUCT_LIST.find((product) => product.id === productId);
  if (!item) return;
  const quantity = getCartQuantity(productId);
  if (delta > 0 && quantity + delta > getProductQuantityLimit(item)) {
    showToast(`この商品の購入上限（${getProductQuantityLimit(item)}点）です。`);
    return;
  }
  if (delta > 0 && productId === "water_2l" && quantity + delta > water2lRushLimit) {
    showToast("水2L×6本は現在の在庫上限です。ほかの水も見てみよう。");
    setTanegirlExpression("worried");
    sfx("deny");
    return;
  }
  if (delta > 0 && getCartTotal() + getDisplayedUnitPrice(item) * delta > budget) {
    showToast("おさいふが足りないよ！ 予算内でえらぼう。");
    setTanegirlExpression("worried");
    sfx("deny");
    return;
  }
  cart[productId] = Math.max(0, quantity + delta);
  if (delta > 0 && flashSaleEndsAt > Date.now() && FLASH_SALE_PRODUCT_IDS.has(productId)) {
    discountedQuantities[productId] = (discountedQuantities[productId] || 0) + delta;
  } else if (delta < 0 && discountedQuantities[productId]) {
    discountedQuantities[productId] = Math.max(0, discountedQuantities[productId] + delta);
    if (discountedQuantities[productId] === 0) delete discountedQuantities[productId];
  }
  if (cart[productId] === 0) {
    delete cart[productId];
    delete discountedQuantities[productId];
  }
  if (delta > 0) {
    animateIntoBasket(productId, source);
    sfx("coin");
    if (TRAP_PRODUCT_IDS.has(productId)) {
      document.querySelector("#guide-message").textContent = "あっ、それを温めるには熱が必要みたい…。停電のときでも食べられるかな？";
      setTanegirlExpression("shock");
    } else {
      const saleText = discountedQuantities[productId] ? "タイムセールで半額だよ！ " : "";
      document.querySelector("#guide-message").textContent = `${saleText}${item.name}を選んだね。${getPersonalizedTip()}`;
      setTanegirlExpression("smile");
    }
  } else {
    setTanegirlExpression("normal");
  }
  updateCart();
  if (delta > 0 && budget - getCartTotal() < 100 && !TRAP_PRODUCT_IDS.has(productId)) {
    setTanegirlExpression("worried");
  }
}

function addReserveQuantity(productId, source) {
  const item = PRODUCT_LIST.find((product) => product.id === productId);
  if (!item || (!item.litres && !item.meals)) return;
  const quantity = getReserveQuantityToAdd(item);
  if (quantity > 0) changeQuantity(productId, quantity, source);
}

function applyExpectedSolution() {
  const solution = getExpectedSolution();
  const total = solution.reduce((sum, entry) => sum + entry.total, 0);
  if (total > budget) {
    showToast(`想定解は予算を${formatYen(total - budget)}超えています。`);
    return;
  }
  Object.keys(cart).forEach((id) => delete cart[id]);
  Object.keys(discountedQuantities).forEach((id) => delete discountedQuantities[id]);
  solution.forEach(({ item, quantity }) => { cart[item.id] = quantity; });
  updateCart();
  showToast("想定解をカゴに入れました。表示された行動を選ぶと100点をねらえます。");
}

function openCartDrawer() {
  cartDrawerOverlay.hidden = false;
  document.querySelector("[data-close-drawer]").focus();
}

function closeCartDrawer() {
  cartDrawerOverlay.hidden = true;
  document.querySelector("#open-cart-button").focus();
}

function openSkipModal() {
  cartDrawerOverlay.hidden = true;
  skipModalOverlay.hidden = false;
  document.querySelector("#confirm-skip-button").focus();
}

function closeSkipModal() {
  skipModalOverlay.hidden = true;
  document.querySelectorAll(".skip-button").forEach((button) => button.focus());
}

async function sfx(kind) {
  if (!soundEnabled) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    showToast("このブラウザーでは効果音を再生できません。");
    return;
  }
  try {
    audioContext = audioContext || new AudioContextClass();
    if (audioContext.state === "suspended") await audioContext.resume();
    const patterns = {
      alarm: [880, 660, 880, 660],
      deny: [180, 130],
      fanfare: [523, 659, 784, 1047],
      sale: [784, 988, 1175, 1568],
      warning: [880, 660, 880],
      coin: [660, 880],
    };
    const notes = patterns[kind] || patterns.coin;
    const start = audioContext.currentTime;
    notes.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "square";
      const duration = kind === "fanfare" || kind === "sale" ? .12 : .09;
      oscillator.frequency.setValueAtTime(frequency, start + index * duration);
      gain.gain.setValueAtTime(.035, start + index * duration);
      gain.gain.exponentialRampToValueAtTime(.001, start + index * duration + duration * .85);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(start + index * duration);
      oscillator.stop(start + index * duration + duration * .9);
    });
  } catch (error) {
    showToast("効果音を再生できませんでした。");
    console.warn("ゲーム効果音の再生に失敗しました。", error);
  }
}

function getInventory() {
  const quantity = (id) => Math.max(0, getCartQuantity(id) - (eventConsumed.products[id] || 0));
  const waterLitres = quantity("water_2l") * 12 + quantity("water_500ml") * 12 + (challengeStarted && wasSkipped ? 3 : 0) - eventConsumed.waterLitres;
  const readyMeals = quantity("retort_curry") + quantity("canned_food") * 4 + quantity("bread_snack") * 2 + (challengeStarted && wasSkipped ? 2 : 0);
  return {
    waterLitres: Math.max(0, waterLitres),
    readyMeals: Math.max(0, readyMeals),
    toilet: quantity("portable_toilet"),
    wipes: quantity("wet_wipes"),
    light: quantity("led_light"),
    batteries: quantity("batteries"),
    diapers: quantity("diapers"),
    milk: quantity("baby_milk"),
    petFood: quantity("pet_food"),
    petSheets: quantity("pet_sheets"),
  };
}

function getTotalSupplyInventory() {
  const skippedStock = challengeStarted && wasSkipped;
  const quantity = (id) => getCartQuantity(id);
  return {
    waterLitres: quantity("water_2l") * 12 + quantity("water_500ml") * 12 + (skippedStock ? 3 : 0),
    readyMeals: quantity("retort_curry") + quantity("canned_food") * 4 + quantity("bread_snack") * 2 + (skippedStock ? 2 : 0),
    toilet: quantity("portable_toilet"),
    wipes: quantity("wet_wipes"),
    light: quantity("led_light"),
    batteries: quantity("batteries"),
    diapers: quantity("diapers"),
    milk: quantity("baby_milk"),
    petFood: quantity("pet_food"),
    petSheets: quantity("pet_sheets"),
  };
}

let wasSkipped = false;

function evaluateChallenge() {
  const inventory = getInventory();
  const judgedInventory = getTotalSupplyInventory();
  const waterRequired = householdSize * 9;
  const mealsRequired = householdSize * 9;
  const checks = [
    {
      key: "water",
      title: "飲料水",
      passed: judgedInventory.waterLitres >= waterRequired,
      ratio: waterRequired ? Math.min(1, judgedInventory.waterLitres / waterRequired) : 1,
      shortages: ["飲料水"],
      reason: `3日分には ${waterRequired}L 必要なのに、${judgedInventory.waterLitres}L しかなかった。`,
    },
    {
      key: "food",
      title: "調理不要の食料",
      passed: judgedInventory.readyMeals >= mealsRequired,
      ratio: mealsRequired ? Math.min(1, judgedInventory.readyMeals / mealsRequired) : 1,
      shortages: ["主食（ご飯・パンなど）", "おかず（缶詰・レトルトなど）"],
      reason: `水やお湯を使わず食べられるものが ${mealsRequired}食 必要なのに、${judgedInventory.readyMeals}食分だった。`,
    },
    {
      key: "toilet",
      title: "携帯トイレ",
      passed: !householdApartment || judgedInventory.toilet >= 3,
      ratio: !householdApartment ? 1 : Math.min(1, judgedInventory.toilet / 3),
      shortages: householdApartment && judgedInventory.toilet < 3 ? ["携帯トイレ（凝固剤・処理袋）"] : [],
      reason: `マンションでは携帯トイレが3個必要なのに、${judgedInventory.toilet}個だった。`,
    },
    {
      key: "baby",
      title: "赤ちゃん用品",
      passed: !householdHasBaby || (judgedInventory.diapers > 0 && judgedInventory.milk > 0),
      ratio: !householdHasBaby ? 1 : ((judgedInventory.diapers > 0 ? 5 : 0) + (judgedInventory.milk > 0 ? 5 : 0)) / 10,
      shortages: householdHasBaby
        ? [...(judgedInventory.diapers === 0 ? ["紙おむつ"] : []), ...(judgedInventory.milk === 0 ? ["粉ミルク・液体ミルク"] : [])]
        : [],
      reason: "赤ちゃんに必要なおむつと液体ミルクのどちらかが足りなかった。",
    },
    {
      key: "pet",
      title: "ペット用品",
      passed: !householdHasPet || (judgedInventory.petFood > 0 && judgedInventory.petSheets > 0),
      ratio: !householdHasPet ? 1 : ((judgedInventory.petFood > 0 ? 5 : 0) + (judgedInventory.petSheets > 0 ? 5 : 0)) / 10,
      shortages: householdHasPet
        ? [...(judgedInventory.petFood === 0 ? ["ペットフード"] : []), ...(judgedInventory.petSheets === 0 ? ["ペットシーツ・トイレ用品"] : [])]
        : [],
      reason: "ペットフードとトイレ用品のどちらかが足りなかった。",
    },
    {
      key: "light",
      title: "明かりと乾電池",
      passed: judgedInventory.light > 0 && judgedInventory.batteries > 0,
      ratio: ((judgedInventory.light > 0 ? 5 : 0) + (judgedInventory.batteries > 0 ? 5 : 0)) / 10,
      shortages: [...(judgedInventory.light === 0 ? ["懐中電灯"] : []), ...(judgedInventory.batteries === 0 ? ["予備電池"] : [])],
      reason: "停電の夜を照らす懐中電灯と、使うための乾電池がそろっていなかった。",
    },
    {
      key: "wipes",
      title: "ウェットティッシュ・体拭き",
      passed: judgedInventory.wipes > 0,
      ratio: judgedInventory.wipes > 0 ? 1 : 0,
      shortages: judgedInventory.wipes === 0 ? ["ウェットティッシュ"] : [],
      reason: "水が使えないときに体をふくウェットティッシュがなかった。",
    },
  ];
  const survivalScore = Math.round(checks.reduce((sum, check) => sum + check.ratio * 10, 0));
  const waterReserve = waterRequired ? Math.max(0, judgedInventory.waterLitres - waterRequired) / waterRequired : 0;
  const foodReserve = mealsRequired ? Math.max(0, judgedInventory.readyMeals - mealsRequired) / mealsRequired : 0;
  const reserveScore = Math.min(10, Math.floor(waterReserve * 100)) + Math.min(10, Math.floor(foodReserve * 100));
  const remaining = Math.max(0, budget - getCartTotal());
  const distinctUseful = PRODUCT_LIST.filter((item) => getCartQuantity(item.id) > 0 && !TRAP_PRODUCT_IDS.has(item.id)).length;
  const shoppingScore = wasSkipped ? 0
    : (remaining >= Math.ceil(budget * .04) ? 4 : 0)
      + (PRODUCT_LIST.every((item) => !TRAP_PRODUCT_IDS.has(item.id) || getCartQuantity(item.id) === 0) ? 3 : 0)
      + (distinctUseful >= 4 ? 3 : 0);
  const score = Math.max(0, Math.min(100, survivalScore + reserveScore + shoppingScore - eventPenalty));
  const failures = checks.filter((check) => !check.passed);
  const shortageSupplyNames = [...new Set(failures.flatMap((check) => check.shortages))];
  return {
    inventory,
    checks,
    failures,
    score,
    breakdown: { survival: survivalScore, reserve: reserveScore, shopping: shoppingScore, eventPenalty },
    shortageSupplyNames,
    firstFailure: failures[0] || null,
  };
}

function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function getSurvivalEvents() {
  const events = [{
    day: "1日目",
    title: "停電！夜の明かりをどうする？",
    description: "暗い店内を抜けて、安全な場所へ移動しよう。選んだ備えは在庫から消費されるよ。",
    options: [
      { label: "懐中電灯と乾電池を使う", detail: "乾電池を1パック消費", requires: ["led_light", "batteries"], consumption: { productId: "batteries", quantity: 1 } },
      { label: "モバイルバッテリーでスマホを照らす", detail: "モバイルバッテリーを1台消費", requires: ["mobile_battery"], consumption: { productId: "mobile_battery", quantity: 1 } },
    ],
  }];
  const secondDay = {
    day: "2日目",
    title: householdApartment ? "断水！トイレをどうする？" : "断水！衛生をどう保つ？",
    description: householdApartment
      ? "水が止まり、マンションのトイレが使えない。家にあるものを選ぼう。"
      : "水が使えない時間が続く。からだを清潔にする方法を選ぼう。",
    options: householdApartment
      ? [
          { label: "携帯トイレを1回分使う", detail: "携帯トイレを1個消費", requires: ["portable_toilet"], consumption: { productId: "portable_toilet", quantity: 1 } },
          { label: "ウェットティッシュで衛生を保つ", detail: "ウェットティッシュを1パック消費", requires: ["wet_wipes"], consumption: { productId: "wet_wipes", quantity: 1 } },
        ]
      : [
          { label: "飲み水を1人1L使う", detail: `飲料水を${householdSize}L消費`, waterLitres: householdSize },
          { label: "ウェットティッシュを使う", detail: "ウェットティッシュを1パック消費", requires: ["wet_wipes"], consumption: { productId: "wet_wipes", quantity: 1 } },
        ],
  };
  events.push(secondDay);
  const thirdDay = {
    day: "3日目",
    title: "3日目、家族に必要なものは？",
    description: answers[4] === "yes"
      ? "最後の日。家族に合わせて備えを使おう。薬やケア用品は、使う人ごとに家で確認してね。"
      : "最後の日。家族に合わせて、残しておきたい備えをひとつ使おう。",
    options: householdHasBaby
      ? [
          { label: "赤ちゃんのおむつを替える", detail: "紙おむつを1パック消費", requires: ["diapers"], consumption: { productId: "diapers", quantity: 1 } },
          { label: "赤ちゃんにミルクをあげる", detail: "液体ミルクを1本消費", requires: ["baby_milk"], consumption: { productId: "baby_milk", quantity: 1 } },
        ]
      : householdHasPet
        ? [
            { label: "ペットにごはんをあげる", detail: "ペットフードを1パック消費", requires: ["pet_food"], consumption: { productId: "pet_food", quantity: 1 } },
            { label: "ペットシーツを交換する", detail: "ペットシーツを1パック消費", requires: ["pet_sheets"], consumption: { productId: "pet_sheets", quantity: 1 } },
          ]
        : answers[4] === "yes"
          ? [
              { label: "家にある薬・ケア用品を確認する", detail: "使う人ごとに確認。ゲーム内の備蓄は消費しない" },
              { label: "ウェットティッシュを使う", detail: "ウェットティッシュを1パック消費", requires: ["wet_wipes"], consumption: { productId: "wet_wipes", quantity: 1 } },
            ]
          : [
            { label: "すぐ食べられる食料を1つ使う", detail: "パン・お菓子を1袋消費", requires: ["bread_snack"], consumption: { productId: "bread_snack", quantity: 1 } },
            { label: "飲み水を1人1L使う", detail: `飲料水を${householdSize}L消費`, waterLitres: householdSize },
          ],
  };
  events.push(thirdDay);
  for (const event of events) {
    event.options.push({
      label: "使える備えがないので、がまんする",
      detail: "安心HPが30減り、最終スコアから8点減点",
      penalty: 8,
    });
  }
  return events;
}

function isEventOptionAvailable(option) {
  if (option.penalty) {
    const event = survivalEvents[currentSurvivalEvent];
    return !event?.options.some((alternative) => alternative !== option
      && !alternative.penalty
      && isEventOptionAvailable(alternative));
  }
  if (option.requires?.some((id) => getCartQuantity(id) - (eventConsumed.products[id] || 0) < 1)) return false;
  if (option.waterLitres && getInventory().waterLitres < option.waterLitres) return false;
  return true;
}

function updateFamilyHp() {
  const value = document.querySelector("#family-hp-value");
  const fill = document.querySelector("#family-hp-fill");
  const track = document.querySelector("#family-hp-track");
  value.textContent = familyHp;
  fill.style.width = `${familyHp}%`;
  track.setAttribute("aria-valuenow", String(familyHp));
  track.classList.toggle("is-low", familyHp <= 50 && familyHp > 20);
  track.classList.toggle("is-critical", familyHp <= 20);
}

function renderSurvivalEvent() {
  const event = survivalEvents[currentSurvivalEvent];
  if (!event) {
    showChallengeOutcome();
    return;
  }
  document.querySelector("#event-kicker").textContent = `${event.day} · 選択`;
  document.querySelector("#event-title").textContent = event.title;
  document.querySelector("#event-copy").textContent = event.description;
  const choiceList = document.querySelector("#event-choice-list");
  choiceList.hidden = false;
  choiceList.innerHTML = event.options.map((option, index) => {
    const available = isEventOptionAvailable(option);
    const unavailableText = option.penalty
      ? "使える備えがないときに選べます"
      : "この品物はカゴにありません";
    return `<button class="event-choice-button" type="button" data-event-choice="${index}" ${available ? "" : "disabled"}>
      <span>${option.label}</span><small>${available ? option.detail : unavailableText}</small>
    </button>`;
  }).join("");
  choiceList.querySelector("button:not(:disabled)")?.focus();
}

function chooseSurvivalOption(optionIndex) {
  const event = survivalEvents[currentSurvivalEvent];
  const option = event?.options[optionIndex];
  if (!option || !isEventOptionAvailable(option)) return;
  if (option.consumption) {
    const { productId, quantity } = option.consumption;
    eventConsumed.products[productId] = (eventConsumed.products[productId] || 0) + quantity;
  }
  eventConsumed.waterLitres += option.waterLitres || 0;
  eventPenalty += option.penalty || 0;
  if (option.penalty) familyHp = Math.max(0, familyHp - 30);
  updateFamilyHp();
  eventHistory.push({
    day: event.day,
    title: event.title,
    choice: option.label,
    detail: option.detail,
    consumedProductId: option.consumption?.productId || "",
    consumedQuantity: option.consumption?.quantity || 0,
    consumedWaterLitres: option.waterLitres || 0,
    scorePenalty: option.penalty || 0,
  });
  const log = document.createElement("li");
  log.textContent = `${event.day} ${option.label}。${option.detail}`;
  const dayLabel = document.createElement("strong");
  dayLabel.textContent = event.day;
  log.prepend(dayLabel);
  document.querySelector("#survival-logs").append(log);
  currentSurvivalEvent += 1;
  sfx(option.penalty ? "deny" : "coin");
  if (option.penalty) {
    setTanegirlExpression("worried");
    document.querySelector("#guide-message").textContent = "つらかったね…。安心HPが減ってしまったよ。家族のために、家にあるものも見直してみよう。";
  } else {
    setTanegirlExpression("smile");
  }
  if (familyHp === 0) {
    showChallengeOutcome({ healthDepleted: true });
    return;
  }
  renderSurvivalEvent();
}

async function beginDisaster(skipped) {
  if (challengeStarted) return;
  challengeStarted = true;
  window.clearInterval(shoppingTimerInterval);
  shoppingTimerInterval = 0;
  window.clearTimeout(autoCheckoutTimeout);
  shoppingDeadline = 0;
  document.querySelectorAll(".shopping-timer").forEach((timer) => { timer.hidden = true; });
  hideBreakingBanner();
  document.querySelectorAll(".shopping-timer").forEach((timer) => timer.classList.remove("is-urgent"));
  wasSkipped = skipped;
  eventStageHost.append(storyStageVisual);
  storyStageVisual.classList.add("is-event");
  storyStageLabel.textContent = "ACT 03 · まちをゆらす地震";
  storyStageVisual.querySelector(".story-stage-fallback").classList.add("is-quake");
  storyStageTag.innerHTML = '<span class="pixel-dot"></span>STAGE 03 / 04 · さいがい';
  document.querySelector("#event-guide-host").append(document.querySelector(".tanegirl-guide"));
  setStorySceneMode("quake");
  if (skipped) {
    Object.keys(cart).forEach((productId) => delete cart[productId]);
    Object.keys(discountedQuantities).forEach((productId) => delete discountedQuantities[productId]);
    updateCart();
  }
  eventConsumed.waterLitres = 0;
  Object.keys(eventConsumed.products).forEach((id) => delete eventConsumed.products[id]);
  eventPenalty = 0;
  eventHistory = [];
  currentSurvivalEvent = 0;
  familyHp = MAX_FAMILY_HP;
  updateFamilyHp();
  document.querySelector("#trap-warning").hidden = true;
  survivalEvents = getSurvivalEvents();
  cartDrawerOverlay.hidden = true;
  skipModalOverlay.hidden = true;
  eventOverlay.hidden = false;
  document.querySelector(".event-siren").hidden = false;
  document.querySelector("#event-choice-list").hidden = true;
  document.querySelector("#event-kicker").textContent = "緊急地震速報";
  document.querySelector("#event-title").textContent = "地震発生！";
  document.querySelector("#event-copy").textContent = skipped
    ? "お店での購入はゼロ。自宅の最低限ストックだけで、3日間を乗り越えられるかな…？"
    : "大きなゆれがスーパーをおそった！ 買い出しカゴの中身で3日間を生きのびよう。";
  document.querySelector("#survival-logs").innerHTML = "";
  document.querySelector("#event-actions").hidden = true;
  setTanegirlExpression("shock");
  document.body.classList.add("is-shaking");
  sfx("alarm");
  await wait(1250);
  document.body.classList.remove("is-shaking");
  document.querySelector(".event-siren").hidden = true;
  if ([...TRAP_PRODUCT_IDS].some((id) => getCartQuantity(id) > 0)) {
    document.querySelector("#trap-warning").hidden = false;
    familyHp = Math.max(0, familyHp - 25);
    updateFamilyHp();
    document.querySelector("#guide-message").textContent = "お湯が使えず、食べられないものがあったね…。";
    sfx("deny");
    await wait(2400);
    document.querySelector("#trap-warning").hidden = true;
  }
  document.querySelector("#event-kicker").textContent = "3 DAYS SURVIVAL";
  document.querySelector("#event-title").textContent = "3日間を生きのびよう";
  document.querySelector("#event-copy").textContent = "毎日ひとつ、使う備えを選んでね。判定は買った量、残った備えは使ったあとの量で表示するよ。";
  renderSurvivalEvent();
}

function showChallengeOutcome({ healthDepleted = false } = {}) {
  if (storyScene) storyScene.pause();
  document.querySelector("#event-choice-list").hidden = true;
  storyStageTag.innerHTML = '<span class="pixel-dot"></span>STAGE 04 / 04 · けっか';
  const challengeResult = evaluateChallenge();
  const healthFailure = {
    title: "家族の安心HP",
    reason: "安心HPが0になり、サバイバルを続けられなかった。",
    shortages: [],
  };
  const result = healthDepleted
    ? {
        ...challengeResult,
        failures: [...challengeResult.failures, healthFailure],
        firstFailure: healthFailure,
      }
    : challengeResult;
  document.querySelector("#event-kicker").textContent = result.firstFailure ? "CHALLENGE FAILED" : "CHALLENGE CLEAR";
  document.querySelector("#event-title").textContent = healthDepleted
    ? "ゲームオーバー：家族の安心HPが0になった…"
    : result.firstFailure
      ? `ゲームオーバー：${result.firstFailure.title}が足りなかった…`
      : "チャレンジクリア！";
  document.querySelector("#event-copy").textContent = result.firstFailure
    ? result.firstFailure.reason
    : "家族に必要な備えがそろって、3日間を乗り越えた！";
  const logList = document.querySelector("#survival-logs");
  logList.innerHTML = "";
  const lines = [
    ["生存必須", `${result.breakdown.survival} / 70 点`],
    ["予備・快適ボーナス", `${result.breakdown.reserve} / 20 点`],
    ["買い物上手ボーナス", `${result.breakdown.shopping} / 10 点`],
    ...(result.breakdown.eventPenalty ? [["備え不足による減点", `−${result.breakdown.eventPenalty} 点`]] : []),
    ["合計スコア", `${result.score} / 100 点`],
  ];
  lines.forEach(([label, value]) => {
    const entry = document.createElement("li");
    entry.innerHTML = `<strong>${label}</strong>${value}`;
    logList.append(entry);
  });
  if (result.firstFailure) {
    const details = document.createElement("li");
    details.textContent = result.shortageSupplyNames.length
      ? `ほかに不足：${result.shortageSupplyNames.join("、")}`
      : `家族の安心HP：${familyHp} / ${MAX_FAMILY_HP}`;
    logList.append(details);
  }
  setTanegirlExpression(result.firstFailure ? "shock" : "smile");
  renderHomeQuests();
  const actions = document.querySelector("#event-actions");
  actions.hidden = false;
  actions.innerHTML = '<button id="go-seed-button" class="pixel-button" type="button">🌱 ⑤ そなえのたねにGO!! <span>▶</span></button>';
  document.querySelector("#go-seed-button").addEventListener("click", () => saveGameResultAndContinue(result));
  sfx(result.firstFailure ? "deny" : "coin");
}

function getHomeQuests() {
  const quests = [];
  quests.push(answers[0] === "yes"
    ? "防災リュックの中身と使用期限を、家族で一緒に確認する"
    : "防災リュックの置き場所と中身を、家族で相談する");
  if (householdCounts.child > 0) quests.push("子どもと、災害時の集合場所や連絡方法を話し合う");
  if (householdCounts.senior > 0) quests.push("高齢の家族が使う薬・眼鏡・補助具の持ち出し方を確認する");
  if (householdHasPet) quests.push("ペット用品と、避難先の受け入れ条件を確認する");
  if (householdApartment) quests.push("断水時に備え、携帯トイレの保管場所を家族で確認する");
  if (answers[4] === "yes") quests.push("必要な薬やケア用品を、使う人ごとに確認してまとめる");
  return quests;
}

function renderHomeQuests() {
  const quests = getHomeQuests();
  const list = document.querySelector("#home-quest-list");
  list.innerHTML = quests.map((quest) => `<li>${quest}</li>`).join("");
  document.querySelector("#home-quest-panel").hidden = false;
}

function saveGameResultAndContinue(result) {
  const purchasedItems = PRODUCT_LIST
    .filter((item) => getCartQuantity(item.id) > 0)
    .map((item) => ({
      id: item.id,
      name: item.name,
      quantity: getCartQuantity(item.id),
      spec: item.spec,
    }));
  const purchasedIds = purchasedItems.flatMap((item) => Array.from({ length: item.quantity }, () => item.id));
  const gameResult = {
    score: result.score,
    isClear: result.failures.length === 0,
    skipped: wasSkipped,
    purchasedIds,
    purchasedItems,
    spent: getCartTotal(),
    eventHistory: eventHistory.map((entry) => ({ ...entry })),
    finalInventory: { ...result.inventory },
    breakdown: { ...result.breakdown },
    shortageSupplyNames: result.shortageSupplyNames,
    playedAt: new Date().toISOString(),
  };
  const latestProgress = loadSavedProgress();
  if (!latestProgress || !isGameReady(latestProgress)) {
    showToast("質問データを確認できませんでした。トップからもう一度始めてください。");
    return;
  }
  savedProgress = { ...latestProgress, gameResult };
  if (!writeSavedProgress(savedProgress)) {
    showToast("ゲーム結果を保存できませんでした。ブラウザーの保存設定を確認してください。");
    return;
  }
  location.href = "../result/result.html";
}

function setSoundToggle() {
  const toggle = document.querySelector("#sound-toggle");
  toggle.setAttribute("aria-pressed", String(soundEnabled));
  toggle.textContent = soundEnabled ? "♪ 効果音 ON" : "♪ 効果音 OFF";
}

function initializeGame() {
  document.querySelector("#family-budget-note").textContent = "";
  renderShop();
  updateCart();
  renderExpectedSolution();
  storyCopy.textContent = getPersonalizedStory();

  document.querySelector("#story-start-button").addEventListener("click", () => {
    soundEnabled = true;
    setSoundToggle();
    sfx("fanfare");
    closeStory();
  });
  document.querySelector("#story-skip-button").addEventListener("click", closeStory);
  document.querySelector("#sound-toggle").addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    setSoundToggle();
    if (soundEnabled) sfx("coin");
  });
  document.querySelector("#apply-expected-solution").addEventListener("click", applyExpectedSolution);
  shopGrid.addEventListener("click", (event) => {
    const reserveButton = event.target.closest("[data-add-reserve]");
    if (reserveButton) {
      addReserveQuantity(reserveButton.dataset.addReserve, reserveButton);
      return;
    }
    const button = event.target.closest("[data-change-quantity]");
    if (button) changeQuantity(button.dataset.productId, Number(button.dataset.changeQuantity), button);
  });
  document.querySelector("#aisle-buttons").addEventListener("click", (event) => {
    const button = event.target.closest("[data-aisle]");
    if (button) moveToAisle(button.dataset.aisle);
  });
  document.querySelector("#event-choice-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-event-choice]");
    if (button) chooseSurvivalOption(Number(button.dataset.eventChoice));
  });
  document.addEventListener("click", (event) => {
    const button = event.target.closest(".cart-line-controls [data-change-quantity]");
    if (button) changeQuantity(button.dataset.productId, Number(button.dataset.changeQuantity), button);
  });
  document.querySelectorAll(".checkout-button").forEach((button) => {
    button.addEventListener("click", () => beginDisaster(false));
  });
  document.querySelectorAll(".skip-button").forEach((button) => {
    button.addEventListener("click", openSkipModal);
  });
  document.querySelector("#open-cart-button").addEventListener("click", openCartDrawer);
  document.querySelector("[data-close-drawer]").addEventListener("click", closeCartDrawer);
  cartDrawerOverlay.addEventListener("click", (event) => {
    if (event.target === cartDrawerOverlay) closeCartDrawer();
  });
  document.querySelector("#cancel-skip-button").addEventListener("click", closeSkipModal);
  document.querySelector("#confirm-skip-button").addEventListener("click", () => beginDisaster(true));
  skipModalOverlay.addEventListener("click", (event) => {
    if (event.target === skipModalOverlay) closeSkipModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !cartDrawerOverlay.hidden) closeCartDrawer();
    if (event.key === "Escape" && !skipModalOverlay.hidden) closeSkipModal();
    if (event.key === "Escape" && !storyOverlay.hidden) closeStory();
    if (event.key === "Tab" && !storyOverlay.hidden) {
      const storyButtons = storyOverlay.querySelectorAll("button:not([disabled])");
      if (storyButtons.length && event.shiftKey && document.activeElement === storyButtons[0]) {
        event.preventDefault();
        storyButtons[storyButtons.length - 1].focus();
      } else if (storyButtons.length && !event.shiftKey && document.activeElement === storyButtons[storyButtons.length - 1]) {
        event.preventDefault();
        storyButtons[0].focus();
      }
    }
  });
  window.addEventListener("pagehide", () => {
    if (storyScene) storyScene.dispose();
  }, { once: true });
  openStory();
}

if (!isGameReady(savedProgress)) {
  location.href = "../index.html";
} else {
  initializeGame();
}
