// 駅名標キャンバスの固定サイズを定義します。
const SIGN_WIDTH = 801;
const SIGN_HEIGHT = 258;
const UPPER_HEIGHT = 196;

// フォームとプレビューで共有する初期表示データです。
const state = {
  routeColor: "#f86b00",
  stationJa: "さつたば",
  stationKana: "さつたば",
  stationEn: "Satutaba",
  leftJa: "進急入野",
  leftEn: "Shinkyu-Hairino",
  rightJa: "5荾角",
  rightEn: "Goryokaku",
};

// state と同じキーを使って、各入力欄のDOMをまとめて取得します。
const fields = Object.fromEntries(
  Object.keys(state).map((key) => [key, document.getElementById(key)]),
);
const controls = document.querySelector(".controls");
const numberList = document.getElementById("numberList");
const numberTemplate = document.getElementById("numberTemplate");
const addNumber = document.getElementById("addNumber");

// プレビュー描画とPNG出力に使う主要なDOMを取得します。
const previewCanvas = document.getElementById("previewCanvas");
const downloadButton = document.getElementById("downloadButton");

function normalizeColorCode(value) {
  // 先頭の # を任意にして、入力された16進カラーだけを取り出します。
  const trimmedValue = value.trim();
  const hexValue = trimmedValue.startsWith("#") ? trimmedValue.slice(1) : trimmedValue;

  // 3桁カラーはCanvasで扱いやすい6桁カラーへ展開します。
  if (/^[0-9a-fA-F]{3}$/.test(hexValue)) {
    return `#${hexValue
      .split("")
      .map((character) => character + character)
      .join("")
      .toLowerCase()}`;
  }

  // 6桁カラーは小文字にそろえて返します。
  if (/^[0-9a-fA-F]{6}$/.test(hexValue)) {
    return `#${hexValue.toLowerCase()}`;
  }

  return null;
}

function syncState() {
  // 通常の入力欄から現在値を読み取り、stateへ反映します。
  for (const [key, input] of Object.entries(fields)) {
    state[key] = input.value;
  }

  drawSign(previewCanvas);
}

function syncColor(control) {
  const picker = control.querySelector('input[type="color"]');
  const code = control.querySelector(".color-code-input");
  picker.addEventListener("input", () => {
    code.value = picker.value;
  });
  code.addEventListener("input", () => {
    const color = normalizeColorCode(code.value);
    code.setCustomValidity(color ? "" : "カラーコードは #RGB または #RRGGBB で入力してください");
    if (color) picker.value = color;
  });
  code.addEventListener("blur", () => {
    code.value = picker.value;
    code.setCustomValidity("");
  });
}

function updateNumberList() {
  const cards = Array.from(numberList.children);
  cards.forEach((card, index) => {
    const title = `ナンバリング ${index + 1}`;
    card.querySelector("strong").textContent = title;
    card.setAttribute("aria-label", title);
    card.querySelector('[data-action="up"]').disabled = index === 0;
    card.querySelector('[data-action="down"]').disabled = index === cards.length - 1;
    card.querySelector('[data-action="remove"]').disabled = cards.length === 1;
  });
  syncState();
}

function appendNumber() {
  const card = numberTemplate.content.firstElementChild.cloneNode(true);
  syncColor(card.querySelector(".color-control"));
  numberList.append(card);
  updateNumberList();
  return card;
}

numberList.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const card = button.closest(".number-card");
  const action = button.dataset.action;
  if (action === "up") {
    card.previousElementSibling.before(card);
  } else if (action === "down") {
    card.nextElementSibling.after(card);
  } else if (action === "remove") {
    card.remove();
  }
  updateNumberList();
});

function setCanvasFont(ctx, size, weight = 700) {
  // Canvas上の文字をアプリ全体と同じ日本語フォントにそろえます。
  ctx.font = `${weight} ${size}px "Noto Sans JP", sans-serif`;
}

function fitCanvasText(ctx, text, maxWidth, maxSize, minSize, weight) {
  // 指定幅に収まるまで、最大サイズから1pxずつ小さくします。
  let size = maxSize;
  do {
    setCanvasFont(ctx, size, weight);
    if (ctx.measureText(text).width <= maxWidth || size <= minSize) {
      return size;
    }
    size -= 1;
  } while (size >= minSize);
  return minSize;
}

function drawText(ctx, text, x, y, options) {
  // 文字描画の共通オプションを展開し、既定値を補います。
  const {
    size,
    weight = 700,
    align = "left",
    baseline = "alphabetic",
    color = "#000000",
    maxWidth = null,
  } = options;

  // Canvasの文字配置と色を設定してから描画します。
  setCanvasFont(ctx, size, weight);
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillStyle = color;
  // 最大幅が指定されている場合はCanvas側の幅制限も使います。
  if (maxWidth) {
    ctx.fillText(text, x, y, maxWidth);
    return;
  }

  ctx.fillText(text, x, y);
}

function roundedRect(ctx, x, y, width, height, radius) {
  // 角丸四角のパスを作成し、塗りや線は呼び出し側で指定します。
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function numberMarkPath(ctx, shape) {
  if (shape === "circle") {
    ctx.beginPath();
    ctx.arc(0, 0, 47.5, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }
  roundedRect(ctx, -47.5, -47.5, 95, 95, 8);
}

function drawNumberMark(ctx, card) {
  const color = card.querySelector('input[type="color"]').value;
  const lineCode = card.querySelector('[name="lineCode"]').value;
  const stationNumber = card.querySelector('[name="stationNumber"]').value;
  card.style.setProperty("--number", color);

  numberMarkPath(ctx, card.querySelector("select").value);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(-47.5, -47.5, 95, 43);
  drawText(ctx, lineCode, 0, -26.5, {
    size: fitCanvasText(ctx, lineCode, 80, 43, 22, 800),
    weight: 800,
    align: "center",
    baseline: "middle",
    color: "#ffffff",
  });
  drawText(ctx, stationNumber, 0, 22.5, {
    size: fitCanvasText(ctx, stationNumber, 82, 47, 24, 800),
    weight: 800,
    align: "center",
    baseline: "middle",
  });
}

function drawNumberMarks(ctx, nameWidth) {
  const cards = Array.from(numberList.children);
  // 1件は従来の中心座標を維持。複数は駅名の左端から16px離して右揃えにします。
  const right = cards.length === 1 ? 197.5 : (SIGN_WIDTH - nameWidth) / 2 - 16;
  const markSize = 100;
  const gap = 10;
  const rows = cards.length >= 4 ? 2 : 1;
  const columns = Math.ceil(cards.length / rows);
  const pitch = markSize + gap;
  const width = columns * pitch - gap;
  const height = rows * pitch - gap;
  const scale = Math.min(1, (right - 16) / width, (UPPER_HEIGHT - 2 * gap) / height);
  const centerY = rows === 1 ? 87.5 : UPPER_HEIGHT / 2;

  cards.forEach((card, index) => {
    // 奇数で下段が1個少ない場合も、駅名側の端をそろえます。
    const row = Math.floor(index / columns);
    const rowEnd = Math.min((row + 1) * columns, cards.length);
    const fromRight = rowEnd - 1 - index;
    const x = right - (markSize / 2 + fromRight * pitch) * scale;
    const y = centerY + (row - (rows - 1) / 2) * pitch * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    drawNumberMark(ctx, card);
    ctx.restore();
  });
}

function drawUpperStationName(ctx) {
  const centerX = 400.5;
  const maxWidth = 372;

  let nameWidth = 0;
  function drawLine(text, y, maxSize, minSize, weight, baseline) {
    const size = fitCanvasText(ctx, text, maxWidth, maxSize, minSize, weight);
    nameWidth = Math.max(nameWidth, Math.min(maxWidth, ctx.measureText(text).width));
    drawText(ctx, text, centerX, y, { size, weight, align: "center", baseline, maxWidth });
  }

  drawLine(state.stationJa, 126, 92, 22, 900, "bottom");
  drawLine(state.stationKana, 134, 24, 12, 700, "top");
  drawLine(state.stationEn, 164, 28, 12, 500, "top");
  return nameWidth;
}

function drawNextStations(ctx) {
  ctx.fillStyle = state.routeColor;
  ctx.fillRect(0, UPPER_HEIGHT, SIGN_WIDTH, SIGN_HEIGHT - UPPER_HEIGHT);

  const leftCenterX = 123;
  const rightCenterX = 689;
  const sidePadding = 16;
  const leftMaxWidth = (leftCenterX - sidePadding) * 2;
  const rightMaxWidth = (SIGN_WIDTH - rightCenterX - sidePadding) * 2;
  const nextJaBottomY = 237;
  const nextEnTopY = 235;

  drawText(ctx, state.leftJa, leftCenterX, nextJaBottomY, {
    size: fitCanvasText(ctx, state.leftJa, leftMaxWidth, 37, 18, 900),
    weight: 900,
    align: "center",
    baseline: "bottom",
    color: "#ffffff",
    maxWidth: leftMaxWidth,
  });
  drawText(ctx, state.leftEn, leftCenterX, nextEnTopY, {
    size: fitCanvasText(ctx, state.leftEn, leftMaxWidth, 20, 12, 700),
    weight: 700,
    align: "center",
    baseline: "top",
    color: "#ffffff",
    maxWidth: leftMaxWidth,
  });

  drawText(ctx, state.rightJa, rightCenterX, nextJaBottomY, {
    size: fitCanvasText(ctx, state.rightJa, rightMaxWidth, 37, 18, 900),
    weight: 900,
    align: "center",
    baseline: "bottom",
    color: "#ffffff",
    maxWidth: rightMaxWidth,
  });
  drawText(ctx, state.rightEn, rightCenterX, nextEnTopY, {
    size: fitCanvasText(ctx, state.rightEn, rightMaxWidth, 20, 12, 700),
    weight: 700,
    align: "center",
    baseline: "top",
    color: "#ffffff",
    maxWidth: rightMaxWidth,
  });
}

function drawSign(canvas) {
  // 対象Canvasの描画コンテキストを取得します。
  const ctx = canvas.getContext("2d");

  // 前回の描画を消し、駅名標全体の白い下地を塗ります。
  ctx.clearRect(0, 0, SIGN_WIDTH, SIGN_HEIGHT);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, SIGN_WIDTH, SIGN_HEIGHT);

  const nameWidth = drawUpperStationName(ctx);
  drawNumberMarks(ctx, nameWidth);
  drawNextStations(ctx);
}

function downloadPng() {
  // 出力直前にフォーム値を反映し、最新状態のプレビューにします。
  syncState();

  // 一時的なリンクを作り、CanvasのPNGデータをダウンロードします。
  const link = document.createElement("a");
  link.download = `${state.stationEn || state.stationJa || "station-sign"}.png`;
  link.href = previewCanvas.toDataURL("image/png");
  link.click();
}

syncColor(controls.querySelector(".color-control"));
controls.addEventListener("input", syncState);
addNumber.addEventListener("click", () => {
  appendNumber().querySelector('[name="lineCode"]').select();
});
appendNumber();

// ボタン操作とフォント読み込み完了時の初期描画を設定します。
downloadButton.addEventListener("click", downloadPng);

document.fonts?.ready.then(syncState);
syncState();
