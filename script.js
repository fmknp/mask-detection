// Global variables
let model, webcam;
const DEFAULT_MODEL_URL = "https://teachablemachine.withgoogle.com/models/7qGwulcmD/";
let currentModelURL = DEFAULT_MODEL_URL;
let isPredicting = false;
let lastPredictTime = 0;
const PREDICT_INTERVAL = 200; // ทำนายทุก 200ms (5 ครั้งต่อวินาที)

// Load model function (for manual loading if needed)
async function loadModel() {
  const urlInput = document.getElementById("modelUrl");
  if (!urlInput) return;
  
  const urlInputValue = urlInput.value.trim();
  if (!urlInputValue) {
    alert("Please enter a model URL");
    return;
  }
  

  currentModelURL = urlInputValue.endsWith('/') ? urlInputValue : urlInputValue + '/';
  
  await init();
}

// Initialize model and webcam
async function init() {
  try {
    // ตรวจสอบว่า tmImage โหลดสำเร็จ
    if (typeof tmImage === 'undefined') {
      throw new Error('tmImage library not loaded. Please check your internet connection.');
    }
    
    if (!currentModelURL) {
      currentModelURL = DEFAULT_MODEL_URL;
    }
    
    updateResult("Loading model...", "loading");
    
    // โหลดโมเดล 
    const modelURL = currentModelURL + "model.json";
    const metadataURL = currentModelURL + "metadata.json";
    
    console.log("Loading model from:", modelURL);
    console.log("Loading metadata from:", metadataURL);
    
    model = await tmImage.load(modelURL, metadataURL);

    // เปิดกล้อง
    webcam = new tmImage.Webcam(300, 300, true);
    await webcam.setup();   // ขอสิทธิ์กล้อง
    await webcam.play();

    const webcamContainer = document.getElementById("webcam-container");
    if (webcamContainer) {
      webcamContainer.appendChild(webcam.canvas);
    }
    
    updateResult("Ready", "mask-detected");
    const predictionsEl = document.getElementById("predictions");
    if (predictionsEl) {
      predictionsEl.innerText = "Starting prediction...";
    }
    
    window.requestAnimationFrame(loop);
  } catch (err) {
    console.error("Error loading model:", err);
    let errorMsg = "Load failed: ";
    if (err.message && err.message.includes("404")) {
      errorMsg += "Model not found. Please check the model URL.\n";
      errorMsg += "Make sure the URL points to a valid Teachable Machine model.";
    } else if (err.message && err.message.includes("tmImage")) {
      errorMsg += "Library not loaded. Check internet connection.";
    } else {
      errorMsg += err.message || "Unknown error";
    }
    updateResult(errorMsg, "loading");
    alert(errorMsg + "\n\nCurrent URL: " + currentModelURL);
  }
}

// Update result display with animation
function updateResult(text, className = "") {
  const resultEl = document.getElementById("result");
  if (!resultEl) return;
  
  resultEl.innerText = text;
  resultEl.className = className;
  
  // Add update animation
  resultEl.classList.add("updated");
  setTimeout(() => {
    resultEl.classList.remove("updated");
  }, 500);
}

// Main prediction loop
async function loop() {
  if (webcam) {
    webcam.update();
  }
  
  // ทำนายแบบเรียลไทม์ทุก PREDICT_INTERVAL ms
  const now = Date.now();
  if (model && !isPredicting && (now - lastPredictTime >= PREDICT_INTERVAL)) {
    isPredicting = true;
    lastPredictTime = now;
    
    try {
      const predictions = await model.predict(webcam.canvas);
      
      // เรียงลำดับตามความน่าจะเป็น
      predictions.sort((a, b) => b.probability - a.probability);
      
      // แสดงผลการทำนายทั้งหมด
      displayPredictions(predictions);
      
      // แสดงผลลัพธ์ที่ดีที่สุดใน result
      const best = predictions[0];
      updateBestResult(best);
      
    } catch (err) {
      console.error("Prediction error:", err);
    } finally {
      isPredicting = false;
    }
  }
  
  requestAnimationFrame(loop);
}

// Display all predictions
function displayPredictions(predictions) {
  const predictionsEl = document.getElementById("predictions");
  if (!predictionsEl) return;
  
  let predictionText = "";
  predictions.forEach((pred, index) => {
    const percentage = (pred.probability * 100).toFixed(1);
    const isBest = index === 0;
    const className = pred.className.charAt(0).toUpperCase() + pred.className.slice(1);
    
    // กำหนดสีตาม class
    let color = "#4a5568"; // สีเริ่มต้น
    if (pred.className.toLowerCase().includes("mask") && !pred.className.toLowerCase().includes("no")) {
      color = "#2e7d32"; // เขียวสำหรับ Mask
    } else if (pred.className.toLowerCase().includes("nomask") || 
               (pred.className.toLowerCase().includes("no") && pred.className.toLowerCase().includes("mask"))) {
      color = "#c62828"; // แดงสำหรับ NoMask
    }
    
    predictionText += `<span style="color: ${color}; font-weight: ${isBest ? '600' : '400'}" class="prediction-item">${isBest ? "● " : "○ "}${className}: ${percentage}%</span><br>`;
  });
  
  predictionsEl.innerHTML = predictionText;
}

// Update best result display
function updateBestResult(best) {
  const bestClassName = best.className.charAt(0).toUpperCase() + best.className.slice(1);
  const percentage = (best.probability * 100).toFixed(1);
  
  // เปลี่ยนสีตาม class (Mask = เขียว, NoMask = แดง)
  const bestClassLower = best.className.toLowerCase();
  let className = "";
  
  if (bestClassLower.includes("mask") && !bestClassLower.includes("no")) {
    // Mask - สีเขียว
    className = "mask-detected";
  } else if (bestClassLower.includes("nomask") || 
             (bestClassLower.includes("no") && bestClassLower.includes("mask"))) {
    // NoMask - สีแดง
    className = "nomask-detected";
  } else {
    // อื่นๆ - สีเทา
    className = "loading";
  }
  
  updateResult(`${bestClassName}: ${percentage}%`, className);
}

// ฟังก์ชันรอให้ library โหลดเสร็จแล้วโหลดโมเดลอัตโนมัติ
function waitForLibrary() {
  if (typeof tmImage !== 'undefined') {
    // โหลดโมเดลอัตโนมัติเมื่อ library พร้อม
    updateResult("Loading model...", "loading");
    init();
  } else {
    setTimeout(waitForLibrary, 50);
  }
}

// เริ่มทำงาน - รอให้ libraries โหลดเสร็จก่อน
window.addEventListener('load', function() {
  waitForLibrary();
});

