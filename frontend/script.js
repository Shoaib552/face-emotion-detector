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

// Add these variables at the top with other variables
let uploadedImage = null;
let uploadCanvas = document.getElementById('uploadCanvas');
let uploadCtx = uploadCanvas.getContext('2d');

// Add these event listeners in your init function
function initUploadSection() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    const analyzeBtn = document.getElementById('analyzeBtn');
    const uploadResults = document.getElementById('uploadResults');

    // Click to browse
    uploadArea.addEventListener('click', () => {
        fileInput.click();
    });

    // File input change
    fileInput.addEventListener('change', handleFileSelect);

    // Drag and drop
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    // Analyze button
    analyzeBtn.addEventListener('click', analyzeUploadedImage);
}

function handleFileSelect(e) {
    if (e.target.files.length) {
        handleFile(e.target.files[0]);
    }
}

function handleFile(file) {
    // Check file type and size
    if (!file.type.startsWith('image/')) {
        alert('Please select an image file');
        return;
    }

    if (file.size > 5 * 1024 * 1024) { // 5MB limit
        alert('Image size should be less than 5MB');
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        uploadedImage = new Image();
        uploadedImage.onload = function() {
            // Update upload area preview
            const uploadArea = document.getElementById('uploadArea');
            uploadArea.innerHTML = `
                <div style="text-align: center;">
                    <img src="${e.target.result}" style="max-width: 200px; max-height: 150px; border-radius: 5px;">
                    <p>${file.name}</p>
                    <p class="upload-hint">Click to change image</p>
                </div>
            `;
            
            // Enable analyze button
            document.getElementById('analyzeBtn').disabled = false;
            
            // Hide previous results
            document.getElementById('uploadResults').style.display = 'none';
        };
        uploadedImage.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

async function analyzeUploadedImage() {
    if (!uploadedImage) return;

    const analyzeBtn = document.getElementById('analyzeBtn');
    const uploadResults = document.getElementById('uploadResults');
    const emotionResults = document.getElementById('uploadEmotionResults');

    // Show loading state
    analyzeBtn.innerHTML = '🔍 Analyzing...';
    analyzeBtn.disabled = true;
    emotionResults.innerHTML = '<div class="loading">Analyzing image for emotions...</div>';

    try {
        // Set up canvas for drawing
        uploadCanvas.width = uploadedImage.width;
        uploadCanvas.height = uploadedImage.height;
        uploadCtx.drawImage(uploadedImage, 0, 0);

        // Convert canvas to blob and send to server
        uploadCanvas.toBlob(async (blob) => {
            try {
                const formData = new FormData();
                formData.append('file', blob, 'image.jpg');

                const response = await fetch('http://127.0.0.1:5000/predict-upload', {
                    method: 'POST',
                    body: formData
                });

                const data = await response.json();

                if (response.ok) {
                    displayUploadResults(data);
                } else {
                    throw new Error(data.error || 'Analysis failed');
                }
            } catch (error) {
                emotionResults.innerHTML = `<div class="error">❌ Error: ${error.message}</div>`;
            } finally {
                analyzeBtn.innerHTML = 'Analyze Image';
                analyzeBtn.disabled = false;
                uploadResults.style.display = 'block';
            }
        }, 'image/jpeg', 0.9);

    } catch (error) {
        emotionResults.innerHTML = `<div class="error">❌ Error: ${error.message}</div>`;
        analyzeBtn.innerHTML = 'Analyze Image';
        analyzeBtn.disabled = false;
    }
}

function displayUploadResults(data) {
    const emotionResults = document.getElementById('uploadEmotionResults');
    
    if (data.faces.length === 0) {
        emotionResults.innerHTML = '<div class="no-faces">😕 No faces detected in the image</div>';
        return;
    }

    // Draw bounding boxes on canvas
    drawBoundingBoxes(data.faces);

    // Display emotion results
    let html = `<div class="results-summary">
        <h4>Detected ${data.faces.length} face${data.faces.length > 1 ? 's' : ''}</h4>
    </div>`;

    data.faces.forEach((face, index) => {
        html += `
        <div class="emotion-result">
            <div class="face-header">
                <span class="face-number">Face ${index + 1}</span>
                <span class="confidence">${(face.confidence * 100).toFixed(1)}% confident</span>
            </div>
            <div class="emotion-bar-container">
                <div class="emotion-label">${getEmoji(face.emotion)} ${face.emotion}</div>
                <div class="emotion-bar">
                    <div class="emotion-fill" style="width: ${face.confidence * 100}%;"></div>
                </div>
            </div>
        </div>
        `;
    });

    emotionResults.innerHTML = html;
}

function drawBoundingBoxes(faces) {
    // Clear canvas and redraw image
    uploadCtx.drawImage(uploadedImage, 0, 0);
    
    faces.forEach((face, index) => {
        const [x, y, w, h] = face.bbox;
        
        // Draw bounding box
        uploadCtx.strokeStyle = '#4CAF50';
        uploadCtx.lineWidth = 3;
        uploadCtx.strokeRect(x, y, w, h);
        
        // Draw label background
        uploadCtx.fillStyle = '#4CAF50';
        const label = `${face.emotion} (${(face.confidence * 100).toFixed(1)}%)`;
        const textWidth = uploadCtx.measureText(label).width;
        uploadCtx.fillRect(x, y - 25, textWidth + 10, 20);
        
        // Draw label text
        uploadCtx.fillStyle = 'white';
        uploadCtx.font = '12px Arial';
        uploadCtx.fillText(label, x + 5, y - 10);
    });
}

// Update your existing init function to include upload section
// Replace your existing init function with this:
function init() {
    initWebcam();
    initUploadSection(); // Add this line
}