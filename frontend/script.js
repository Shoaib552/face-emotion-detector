// frontend/script.js

const video = document.getElementById("webcam");
const overlay = document.getElementById("overlay");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const mainEmotion = document.getElementById("mainEmotion");
const confidenceText = document.getElementById("confidence");

let stream = null;
let captureInterval = null;

async function startCamera(){
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    video.srcObject = stream;

    video.addEventListener("loadedmetadata", () => {
      overlay.width = video.videoWidth;
      overlay.height = video.videoHeight;
    });

    // start frame sending loop
    captureInterval = setInterval(captureAndSend, 300); // every 300ms
    startBtn.classList.add("hidden");
    stopBtn.classList.remove("hidden");
  } catch (err) {
    alert("Could not start camera: " + err.message);
  }
}

function stopCamera(){
  if (captureInterval) {
    clearInterval(captureInterval);
    captureInterval = null;
  }
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
  }
  startBtn.classList.remove("hidden");
  stopBtn.classList.add("hidden");
  mainEmotion.textContent = "No face detected";
  confidenceText.textContent = "";
  clearCanvas();
}

function clearCanvas(){
  const ctx = overlay.getContext("2d");
  ctx.clearRect(0, 0, overlay.width, overlay.height);
}

async function captureAndSend() {
  if (!video.videoWidth) return;
  // draw current frame to an offscreen canvas
  const temp = document.createElement("canvas");
  temp.width = video.videoWidth;
  temp.height = video.videoHeight;
  const tctx = temp.getContext("2d");
  tctx.drawImage(video, 0, 0, temp.width, temp.height);

  // convert to dataURL
  const dataURL = temp.toDataURL("image/jpeg", 0.7);

  // send to backend
  try {
    const res = await fetch("http://localhost:5000/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: dataURL })
    });
    if (!res.ok) {
      // console.error(await res.text());
      return;
    }
    const json = await res.json();
    drawResults(json);
  } catch (err) {
    // network error: backend probably not running
    // console.error(err);
  }
}

function drawResults(json) {
  clearCanvas();
  const ctx = overlay.getContext("2d");
  overlay.style.display = "block";
  if (!json.faces || json.faces.length === 0) {
    mainEmotion.textContent = "No face detected";
    confidenceText.textContent = "";
    return;
  }

  // take first face for main display
  const top = json.faces[0];
  mainEmotion.textContent = capitalize(top.emotion) + " " + emojiFor(top.emotion);
  confidenceText.textContent = "Confidence: " + (top.confidence * 100).toFixed(1) + "%";

  // draw bounding boxes for all faces
  ctx.lineWidth = 3;
  json.faces.forEach(f => {
    const [x, y, w, h] = f.bbox;
    ctx.strokeStyle = "rgba(99,102,241,0.9)"; // indigo-ish
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = "rgba(99,102,241,0.9)";
    const label = `${capitalize(f.emotion)} ${(f.confidence*100).toFixed(0)}%`;
    ctx.font = "18px sans-serif";
    const textW = ctx.measureText(label).width;
    ctx.fillRect(x, y - 26, textW + 12, 26);
    ctx.fillStyle = "white";
    ctx.fillText(label, x + 6, y - 6);
  });
}

function capitalize(s){ return s.charAt(0).toUpperCase() + s.slice(1); }

function emojiFor(em){
  const map = {
    angry: "😡",
    disgust: "🤢",
    fear: "😨",
    happy: "😊",
    sad: "😢",
    surprise: "😮",
    neutral: "😐"
  };
  return map[em] || "";
}

startBtn.addEventListener("click", startCamera);
stopBtn.addEventListener("click", stopCamera);
