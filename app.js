"use strict";

const modelBase = "https://teachablemachine.withgoogle.com/models/t2XWZrvBw/";
const file = document.querySelector("#file");
const photo = document.querySelector("#photo");
const camera = document.querySelector("#camera");
const preview = document.querySelector("#preview");
const drop = document.querySelector("#drop");
const upload = document.querySelector("#upload");
const webcam = document.querySelector("#webcam");
const reset = document.querySelector("#reset");
const status = document.querySelector("#status");
const result = document.querySelector("#result");
const title = document.querySelector("#result-title");
const scores = document.querySelector("#scores");
let modelRequest;
let stream;
let photoUrl;
let operation = 0;

function loadModel() {
  modelRequest ??= Promise.resolve()
    .then(() => window.tmImage.load(modelBase + "model.json", modelBase + "metadata.json"))
    .catch(error => {
      modelRequest = undefined;
      throw error;
    });
  return modelRequest;
}

function stopCamera() {
  stream?.getTracks().forEach(track => track.stop());
  stream = undefined;
  camera.srcObject = null;
  camera.hidden = true;
  webcam.textContent = "카메라 켜기";
  webcam.disabled = false;
}

function clearPhoto() {
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = undefined;
  photo.removeAttribute("src");
  photo.hidden = true;
}

function prepare() {
  operation += 1;
  stopCamera();
  clearPhoto();
  result.hidden = true;
  drop.hidden = false;
  reset.hidden = false;
  status.textContent = "";
  return operation;
}

function labelFor(value) {
  if (/강아지|개상|멍멍|puppy|dog/i.test(value)) return "강아지상";
  if (/고양이|냥이|kitten|cat/i.test(value)) return "고양이상";
  return value;
}

function drawResults(predictions) {
  const sorted = [...predictions].sort((a, b) => b.probability - a.probability);
  if (!sorted.length) throw new Error("Empty prediction");
  const top = labelFor(sorted[0].className);
  const icon = { "강아지상": "🐶 ", "고양이상": "🐱 " }[top] ?? "";
  title.textContent = "나의 동물상은 " + icon + top + "!";
  scores.replaceChildren();
  for (const prediction of sorted) {
    const name = labelFor(prediction.className);
    const percent = Math.round(prediction.probability * 100);
    const row = document.createElement("div");
    row.className = "score";
    const label = document.createElement("span");
    const value = document.createElement("span");
    label.textContent = name;
    value.textContent = percent + "%";
    row.append(label, value);
    const bar = document.createElement("progress");
    bar.max = 100;
    bar.value = percent;
    bar.setAttribute("aria-label", name);
    scores.append(row, bar);
  }
  result.hidden = false;
}

async function analyze(source, id) {
  status.textContent = "사진을 분석하고 있어요…";
  try {
    const model = await loadModel();
    if (id !== operation) return;
    const predictions = await model.predict(source);
    if (id !== operation) return;
    drawResults(predictions);
    status.textContent = "분석이 끝났어요.";
  } catch (error) {
    if (id !== operation) return;
    console.error(error);
    status.textContent = "분석하지 못했어요. 인터넷 연결을 확인하고 사진을 다시 선택해 주세요.";
  }
}

async function usePhoto(blob) {
  if (!blob) return;
  const id = prepare();
  if (blob.type && !blob.type.startsWith("image/")) {
    status.textContent = "이미지 파일을 선택해 주세요.";
    return;
  }
  status.textContent = "사진을 불러오고 있어요…";
  photoUrl = URL.createObjectURL(blob);
  photo.src = photoUrl;
  try {
    await photo.decode();
  } catch {
    if (id !== operation) return;
    clearPhoto();
    status.textContent = "사진을 열 수 없어요. JPG, PNG 또는 WebP 사진을 선택해 주세요.";
    return;
  }
  if (id !== operation) return;
  drop.hidden = true;
  photo.hidden = false;
  await analyze(photo, id);
}

async function openCamera() {
  const id = prepare();
  webcam.disabled = true;
  status.textContent = "카메라 접근 권한을 요청하고 있어요…";
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera unavailable");
    const requested = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user" }
    });
    if (id !== operation) {
      requested.getTracks().forEach(track => track.stop());
      return;
    }
    stream = requested;
    camera.srcObject = stream;
    drop.hidden = true;
    camera.hidden = false;
    await camera.play();
    if (id !== operation) return;
    webcam.disabled = false;
    webcam.textContent = "촬영하고 분석하기";
    status.textContent = "얼굴을 화면 중앙에 맞춰 주세요.";
  } catch (error) {
    if (id !== operation) return;
    stopCamera();
    drop.hidden = false;
    status.textContent = "카메라를 사용할 수 없어요. 권한을 확인하거나 사진을 선택해 주세요.";
  }
}

function capture() {
  if (camera.readyState < 2 || !camera.videoWidth) {
    status.textContent = "카메라가 준비되면 다시 눌러 주세요.";
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = camera.videoWidth;
  canvas.height = camera.videoHeight;
  const context = canvas.getContext("2d");
  if (!context) {
    status.textContent = "사진을 촬영할 수 없어요. 사진 선택을 이용해 주세요.";
    return;
  }
  context.translate(canvas.width, 0);
  context.scale(-1, 1);
  context.drawImage(camera, 0, 0);
  const id = operation;
  webcam.disabled = true;
  canvas.toBlob(blob => {
    if (id !== operation) return;
    if (blob) {
      void usePhoto(blob);
      return;
    }
    webcam.disabled = false;
    status.textContent = "사진을 저장하지 못했어요. 다시 촬영해 주세요.";
  }, "image/jpeg", 0.92);
}

upload.addEventListener("click", () => file.click());
drop.addEventListener("click", () => file.click());
file.addEventListener("change", () => {
  const selected = file.files[0];
  file.value = "";
  void usePhoto(selected);
});
webcam.addEventListener("click", () => stream ? capture() : void openCamera());
reset.addEventListener("click", () => {
  prepare();
  reset.hidden = true;
  upload.focus();
});
preview.addEventListener("dragover", event => {
  event.preventDefault();
  preview.classList.add("dragging");
});
preview.addEventListener("dragleave", event => {
  if (!preview.contains(event.relatedTarget)) preview.classList.remove("dragging");
});
preview.addEventListener("drop", event => {
  event.preventDefault();
  preview.classList.remove("dragging");
  void usePhoto(event.dataTransfer.files[0]);
});
window.addEventListener("pagehide", () => {
  if (stream || webcam.disabled) prepare();
});
