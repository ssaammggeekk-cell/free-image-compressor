"use strict";

const MAX_FILES = 20;
const RECOMMENDED_MAX_BYTES = 10 * 1024 * 1024;
const SUPPORTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const OUTPUT_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};
const JSZIP_CDN_URL = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";

let jsZipLoadPromise = null;

const state = {
  files: [],
  results: [],
  isProcessing: false
};

const elements = {
  dropZone: document.getElementById("dropZone"),
  imageInput: document.getElementById("imageInput"),
  messageBox: document.getElementById("messageBox"),
  qualityRange: document.getElementById("qualityRange"),
  qualityValue: document.getElementById("qualityValue"),
  formatSelect: document.getElementById("formatSelect"),
  resizeSelect: document.getElementById("resizeSelect"),
  compressButton: document.getElementById("compressButton"),
  resetButton: document.getElementById("resetButton"),
  progressBox: document.getElementById("progressBox"),
  progressText: document.getElementById("progressText"),
  fileList: document.getElementById("fileList"),
  fileCount: document.getElementById("fileCount"),
  resultsList: document.getElementById("resultsList"),
  downloadAllButton: document.getElementById("downloadAllButton"),
  summaryText: document.getElementById("summaryText")
};

bindEvents();
renderFileList();
renderResults();

function bindEvents() {
  elements.dropZone.addEventListener("click", () => elements.imageInput.click());
  elements.dropZone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      elements.imageInput.click();
    }
  });

  elements.imageInput.addEventListener("change", (event) => {
    addFiles(event.target.files);
    elements.imageInput.value = "";
  });

  ["dragenter", "dragover"].forEach((eventName) => {
    elements.dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      elements.dropZone.classList.add("dragging");
    });
  });

  ["dragleave", "drop"].forEach((eventName) => {
    elements.dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      elements.dropZone.classList.remove("dragging");
    });
  });

  elements.dropZone.addEventListener("drop", (event) => addFiles(event.dataTransfer.files));

  elements.qualityRange.addEventListener("input", () => {
    elements.qualityValue.textContent = `${elements.qualityRange.value}%`;
  });

  elements.compressButton.addEventListener("click", processImages);
  elements.resetButton.addEventListener("click", resetTool);
  elements.downloadAllButton.addEventListener("click", downloadAllAsZip);
}

function addFiles(fileList) {
  const validation = validateFiles(Array.from(fileList || []));
  if (validation.accepted.length > 0) {
    state.files.push(...validation.accepted);
    clearResults();
  }

  showMessages(validation.messages);
  renderFileList();
  renderResults();
}

function validateFiles(files) {
  const messages = [];
  const accepted = [];
  const remainingSlots = MAX_FILES - state.files.length;

  if (remainingSlots <= 0) {
    return {
      accepted,
      messages: [{ type: "error", text: `이미지는 최대 ${MAX_FILES}장까지만 업로드할 수 있습니다.` }]
    };
  }

  if (files.length > remainingSlots) {
    messages.push({
      type: "warning",
      text: `최대 ${MAX_FILES}장 제한 때문에 ${remainingSlots}장만 추가했습니다.`
    });
  }

  files.slice(0, remainingSlots).forEach((file) => {
    if (!SUPPORTED_TYPES.has(file.type)) {
      messages.push({
        type: "error",
        text: `${file.name}은 지원하지 않는 형식입니다. JPG, PNG, WebP만 사용할 수 있으며 GIF와 HEIC는 지원하지 않습니다.`
      });
      return;
    }

    const item = {
      id: globalThis.crypto && globalThis.crypto.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      file,
      warning: ""
    };

    if (file.size > RECOMMENDED_MAX_BYTES) {
      item.warning = "10MB를 초과한 이미지입니다. 처리 시간이 길어질 수 있습니다.";
      messages.push({ type: "warning", text: `${file.name}은 10MB를 초과해 처리 시간이 길어질 수 있습니다.` });
    }

    accepted.push(item);
  });

  if (accepted.length > 0) {
    messages.push({ type: "success", text: `${accepted.length}장의 이미지를 업로드 목록에 추가했습니다.` });
  }

  return { accepted, messages };
}

function renderFileList() {
  elements.fileCount.textContent = `${state.files.length}장`;

  if (state.files.length === 0) {
    elements.fileList.className = "file-list empty-state";
    elements.fileList.textContent = "아직 선택된 이미지가 없습니다.";
    return;
  }

  elements.fileList.className = "file-list";
  elements.fileList.innerHTML = "";

  state.files.forEach((item) => {
    const row = document.createElement("div");
    row.className = "file-item";

    const textWrap = document.createElement("div");
    const name = document.createElement("p");
    name.className = "file-name";
    name.textContent = item.file.name;

    const meta = document.createElement("p");
    meta.className = "file-meta";
    meta.textContent = `${formatFileSize(item.file.size)} · ${formatMime(item.file.type)}`;

    textWrap.append(name, meta);

    if (item.warning) {
      const warning = document.createElement("p");
      warning.className = "file-warning";
      warning.textContent = item.warning;
      textWrap.appendChild(warning);
    }

    const removeButton = document.createElement("button");
    removeButton.className = "remove-file";
    removeButton.type = "button";
    removeButton.textContent = "삭제";
    removeButton.addEventListener("click", () => {
      state.files = state.files.filter((fileItem) => fileItem.id !== item.id);
      clearResults();
      renderFileList();
      renderResults();
    });

    row.append(textWrap, removeButton);
    elements.fileList.appendChild(row);
  });
}

function renderResults() {
  if (state.results.length === 0) {
    elements.resultsList.className = "results-list empty-state";
    elements.resultsList.textContent = "결과가 없습니다.";
    elements.downloadAllButton.classList.add("hidden");
    elements.summaryText.textContent = "압축 후 결과가 여기에 표시됩니다.";
    return;
  }

  elements.resultsList.className = "results-list";
  elements.resultsList.innerHTML = "";
  elements.downloadAllButton.classList.toggle("hidden", state.results.length < 2);

  const originalTotal = state.results.reduce((sum, result) => sum + result.originalSize, 0);
  const compressedTotal = state.results.reduce((sum, result) => sum + result.outputSize, 0);
  const savedTotal = Math.max(0, originalTotal - compressedTotal);
  const reduction = originalTotal > 0 ? (savedTotal / originalTotal) * 100 : 0;
  elements.summaryText.textContent = `총 ${formatFileSize(savedTotal)} 절약, 평균 ${reduction.toFixed(1)}% 감소`;

  state.results.forEach((result) => {
    const card = document.createElement("article");
    card.className = "result-card";

    const preview = document.createElement("img");
    preview.src = result.previewUrl;
    preview.alt = `${result.originalName} 압축 결과 미리보기`;

    const body = document.createElement("div");
    const header = document.createElement("div");
    header.className = "result-header";

    const title = document.createElement("p");
    title.className = "result-title";
    title.textContent = result.originalName;

    const format = document.createElement("span");
    format.className = "result-format";
    format.textContent = formatMime(result.mimeType);

    header.append(title, format);

    const stats = document.createElement("div");
    stats.className = "stats-grid";
    stats.append(
      createStat("원본", formatFileSize(result.originalSize)),
      createStat("압축 후", formatFileSize(result.outputSize)),
      createStat(result.isLarger ? "증가/절약" : "절약", result.isLarger ? `+${formatFileSize(result.outputSize - result.originalSize)}` : formatFileSize(result.savedBytes), result.isLarger ? "warning" : "success"),
      createStat("감소율", result.isLarger ? "0%" : `${result.reductionPercent.toFixed(1)}%`, result.isLarger ? "warning" : "success")
    );

    const actions = document.createElement("div");
    actions.className = "result-actions";

    const downloadButton = document.createElement("button");
    downloadButton.className = "button primary";
    downloadButton.type = "button";
    downloadButton.textContent = "다운로드";
    downloadButton.addEventListener("click", () => downloadFile(result.blob, result.filename));

    const note = document.createElement("p");
    note.className = "result-note";
    note.textContent = `${result.width}×${result.height}px로 저장됨`;

    actions.append(downloadButton, note);
    body.append(header, stats, actions);
    card.append(preview, body);
    elements.resultsList.appendChild(card);
  });
}

function createStat(label, value, tone = "") {
  const stat = document.createElement("div");
  stat.className = tone ? `stat ${tone}` : "stat";

  const labelElement = document.createElement("span");
  labelElement.textContent = label;

  const valueElement = document.createElement("strong");
  valueElement.textContent = value;

  stat.append(labelElement, valueElement);
  return stat;
}

async function processImages() {
  if (state.isProcessing) return;

  if (state.files.length === 0) {
    showMessages([{ type: "error", text: "먼저 압축할 이미지를 선택해주세요." }]);
    return;
  }

  clearResults();
  setProcessing(true);
  showMessages([]);

  const options = {
    quality: Number(elements.qualityRange.value) / 100,
    outputType: elements.formatSelect.value,
    maxWidth: elements.resizeSelect.value === "original" ? null : Number(elements.resizeSelect.value)
  };

  const messages = [];

  for (let index = 0; index < state.files.length; index += 1) {
    const item = state.files[index];
    elements.progressText.textContent = `${index + 1}/${state.files.length} 처리 중: ${item.file.name}`;

    try {
      const result = await compressImage(item.file, options);
      state.results.push(result);
      renderResults();
    } catch (error) {
      messages.push({
        type: "error",
        text: `${item.file.name} 처리 중 문제가 발생했습니다. ${error.message || "다른 이미지로 다시 시도해주세요."}`
      });
    }

    await waitForFrame();
  }

  setProcessing(false);

  if (state.results.length > 0) {
    messages.unshift({ type: "success", text: `${state.results.length}장의 이미지 압축을 완료했습니다.` });
  }

  showMessages(messages);
}

async function compressImage(file, options) {
  const { image, objectUrl } = await readImageFile(file);

  try {
    const targetSize = calculateTargetSize(image.naturalWidth, image.naturalHeight, options.maxWidth);
    const canvas = document.createElement("canvas");
    canvas.width = targetSize.width;
    canvas.height = targetSize.height;

    const context = canvas.getContext("2d", { alpha: options.outputType !== "image/jpeg" });
    if (!context) throw new Error("브라우저에서 캔버스를 만들 수 없습니다.");

    if (options.outputType === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, targetSize.width, targetSize.height);

    const blob = await canvasToBlob(canvas, options.outputType, options.quality);
    const previewUrl = URL.createObjectURL(blob);
    const savedBytes = Math.max(0, file.size - blob.size);
    const reductionPercent = file.size > 0 ? (savedBytes / file.size) * 100 : 0;

    return {
      originalName: file.name,
      originalSize: file.size,
      outputSize: blob.size,
      savedBytes,
      reductionPercent,
      isLarger: blob.size > file.size,
      blob,
      previewUrl,
      filename: makeOutputFilename(file.name, options.outputType),
      mimeType: options.outputType,
      width: targetSize.width,
      height: targetSize.height
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => resolve({ image, objectUrl });
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("이미지를 읽을 수 없습니다. 파일이 손상되었거나 지원하지 않는 형식일 수 있습니다."));
    };

    image.src = objectUrl;
  });
}

function calculateTargetSize(width, height, maxWidth) {
  if (!maxWidth || width <= maxWidth) {
    return { width, height };
  }

  const ratio = maxWidth / width;
  return {
    width: Math.round(width * ratio),
    height: Math.round(height * ratio)
  };
}

function canvasToBlob(canvas, outputType, quality) {
  return new Promise((resolve, reject) => {
    const qualityOption = outputType === "image/png" ? undefined : quality;
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("압축 결과를 만들 수 없습니다. 브라우저가 선택한 출력 형식을 지원하는지 확인해주세요."));
        return;
      }
      if (outputType !== "image/png" && blob.type && blob.type !== outputType) {
        reject(new Error(`${formatMime(outputType)} 저장을 브라우저가 지원하지 않습니다. 다른 출력 형식을 선택해주세요.`));
        return;
      }
      resolve(blob);
    }, outputType, qualityOption);
  });
}

function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadAllAsZip() {
  if (state.results.length === 0) {
    showMessages([{ type: "error", text: "다운로드할 압축 결과가 없습니다." }]);
    return;
  }

  if (state.results.length === 1) {
    downloadFile(state.results[0].blob, state.results[0].filename);
    return;
  }

  setProcessing(true);
  elements.progressText.textContent = "ZIP 다운로드를 준비하는 중입니다.";

  try {
    const JSZip = await loadJSZip();
    elements.progressText.textContent = "ZIP 파일을 만드는 중입니다.";
    const zip = new JSZip();
    state.results.forEach((result) => {
      zip.file(result.filename, result.blob);
    });

    const zipBlob = await zip.generateAsync({ type: "blob" });
    downloadFile(zipBlob, "compressed-images.zip");
    showMessages([{ type: "success", text: "ZIP 파일 다운로드를 준비했습니다." }]);
  } catch (error) {
    showMessages([{ type: "warning", text: `${error.message || "ZIP 파일을 만들지 못했습니다."} 개별 다운로드 버튼을 사용해주세요.` }]);
  } finally {
    setProcessing(false);
  }
}

function loadJSZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  if (jsZipLoadPromise) return jsZipLoadPromise;

  jsZipLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = JSZIP_CDN_URL;
    script.async = true;
    script.onload = () => {
      if (window.JSZip) {
        resolve(window.JSZip);
      } else {
        reject(new Error("ZIP 다운로드 라이브러리를 사용할 수 없습니다."));
      }
    };
    script.onerror = () => reject(new Error("ZIP 다운로드 라이브러리를 불러오지 못했습니다."));
    document.head.appendChild(script);
  }).catch((error) => {
    jsZipLoadPromise = null;
    throw error;
  });

  return jsZipLoadPromise;
}

function resetTool() {
  state.files = [];
  clearResults();
  elements.imageInput.value = "";
  showMessages([]);
  renderFileList();
  renderResults();
}

function clearResults() {
  state.results.forEach((result) => URL.revokeObjectURL(result.previewUrl));
  state.results = [];
}

function setProcessing(isProcessing) {
  state.isProcessing = isProcessing;
  elements.compressButton.disabled = isProcessing;
  elements.resetButton.disabled = isProcessing;
  elements.downloadAllButton.disabled = isProcessing;
  elements.progressBox.classList.toggle("hidden", !isProcessing);

  if (!isProcessing) {
    elements.progressText.textContent = "처리 준비 중입니다.";
  }
}

function showMessages(messages) {
  elements.messageBox.innerHTML = "";
  messages.forEach((message) => {
    const item = document.createElement("div");
    item.className = `message ${message.type}`;
    item.textContent = message.text;
    elements.messageBox.appendChild(item);
  });
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 100 ? 0 : 2)} MB`;
}

function formatMime(mimeType) {
  if (mimeType === "image/jpeg") return "JPG";
  if (mimeType === "image/png") return "PNG";
  if (mimeType === "image/webp") return "WebP";
  return "이미지";
}

function makeOutputFilename(originalName, mimeType) {
  const extension = OUTPUT_EXTENSIONS[mimeType] || "jpg";
  const baseName = originalName.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]+/g, "-").trim() || "image";
  return `${baseName}-compressed.${extension}`;
}

function waitForFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}
