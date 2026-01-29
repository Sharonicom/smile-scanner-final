let faceMesh;
let video;
let uploadedImage;
let faces = [];

// משתנים למצבי עבודה
let mode = 'menu'; 
let scanX = 0; 
let btnWebcam, fileInput;

// מערכת הסאונד (Warm Pad)
let osc1, osc2, osc3, oscBass;
let soundFilter;

// קו מתאר שפתיים
let lipIndices = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 146, 91, 181, 84, 17];

function preload() {
  faceMesh = ml5.faceMesh({ maxFaces: 5, refineLandmarks: true });
}

function setup() {
  // יצירת קנבס שמתאים למסך אך לא ענק מדי
  createCanvas(640, 480);
  
  // הגדרת ממשק משתמש
  setupUI();

  // --- הגדרת סאונד ---
  soundFilter = new p5.LowPass();

  // גלי משולש לצליל רך ועצי
  osc1 = new p5.Oscillator('triangle'); osc1.freq(261.63); // C4
  osc2 = new p5.Oscillator('triangle'); osc2.freq(329.63); // E4
  osc3 = new p5.Oscillator('triangle'); osc3.freq(392.00); // G4
  oscBass = new p5.Oscillator('triangle'); oscBass.freq(130.81); // Bass

  // חיבור לפילטר
  osc1.disconnect(); osc1.connect(soundFilter);
  osc2.disconnect(); osc2.connect(soundFilter);
  osc3.disconnect(); osc3.connect(soundFilter);
  oscBass.disconnect(); oscBass.connect(soundFilter);
  
  // התחלה בווליום 0
  osc1.start(); osc1.amp(0);
  osc2.start(); osc2.amp(0);
  osc3.start(); osc3.amp(0);
  oscBass.start(); oscBass.amp(0);
}

function setupUI() {
  // יצירת כפתור מצלמה - מיקום מותאם
  btnWebcam = createButton('📷 הפעלת מצלמה');
  btnWebcam.position(width/2 - 140, height/2 + 20);
  btnWebcam.mousePressed(startWebcam);

  // כפתור העלאת קובץ
  fileInput = createFileInput(handleFile);
  fileInput.position(width/2 + 20, height/2 + 30);
}

function draw() {
  background(240, 235, 230); // צבע רקע תואם ל-CSS

  if (mode === 'menu') {
    textAlign(CENTER);
    noStroke();
    
    // כותרת ראשית
    fill(80);
    textSize(32);
    text("Resonant Smiles", width/2, height/2 - 60);
    
    // כותרת משנית
    fill(120);
    textSize(16);
    text("סריקה רגשית וסינתזה קולית", width/2, height/2 - 30);
  } 
  
  else if (mode === 'webcam') {
    image(video, 0, 0, width, height);
    let currentSmile = 0;
    if (faces.length > 0) {
      drawLipOutline(faces[0]);
      currentSmile = calculateSmile(faces[0]);
    }
    updateSound(currentSmile);
  } 
  
  else if (mode === 'scan') {
    // מירכוז התמונה ושמירה על יחס גובה-רוחב
    let imgRatio = uploadedImage.width / uploadedImage.height;
    let canvasRatio = width / height;
    let renderW, renderH;
    
    if (imgRatio > canvasRatio) {
        renderW = width;
        renderH = width / imgRatio;
    } else {
        renderH = height;
        renderW = height * imgRatio;
    }
    
    // ציור התמונה במרכז
    let xOffset = (width - renderW) / 2;
    let yOffset = (height - renderH) / 2;
    image(uploadedImage, xOffset, yOffset, renderW, renderH);

    // התאמת הקואורדינטות (כי התמונה שונתה בגודל) - פתרון פשוט: ציור על פי הסריקה
    // הערה: לדיוק מירבי בשינוי גודל צריך מטריצת טרנספורמציה, 
    // כאן נשמור על פשטות ונצייר רק את הסורק והאינטראקציה
    drawScanner();
  }
}

function drawScanner() {
  scanX += 2; 
  if (scanX > width) scanX = 0; 

  // קו הסורק
  stroke(255, 105, 180, 180); 
  strokeWeight(2);
  line(scanX, 0, scanX, height);

  let foundSmileInScan = 0;
  // בדיקה פשוטה מול הפנים שזוהו
  for (let face of faces) {
    let mLeft = face.keypoints[61];
    let mRight = face.keypoints[291];
    
    // התאמה למיקום אם התמונה לא ממלאת את המסך (Simplified)
    // לצורך הפרויקט הזה, ההנחה היא שהמשתמש מעלה תמונות לרוחב
    
    if (scanX > mLeft.x && scanX < mRight.x) {
      foundSmileInScan = calculateSmile(face);
      
      // הבהוב עדין בזיהוי
      noStroke(); 
      fill(255, 255, 255, 120);
      ellipse(scanX, (mLeft.y + mRight.y)/2, 80);
    }
  }
  updateSound(foundSmileInScan);
}

function calculateSmile(face) {
  let mLeft = face.keypoints[61];
  let mRight = face.keypoints[291];
  let mouthWidth = dist(mLeft.x, mLeft.y, mRight.x, mRight.y);
  return map(mouthWidth, 10, 80, 0, 1, true); 
}

function updateSound(smileFactor) {
  let targetVol = map(smileFactor, 0, 1, 0, 0.3);
  let filterFreq = map(smileFactor, 0, 1, 100, 2000); 
  
  let vibrato = sin(frameCount * 0.05) * 1.5; 
  
  osc1.freq(261.63 + vibrato);
  osc2.freq(329.63 + vibrato);
  osc3.freq(392.00 + vibrato);
  
  osc1.amp(targetVol, 0.2);
  osc2.amp(targetVol, 0.2);
  osc3.amp(targetVol, 0.2);
  oscBass.amp(targetVol + 0.1, 0.2); 
  
  soundFilter.freq(filterFreq, 0.2);
}

function drawLipOutline(face) {
  beginShape(); noFill(); stroke(255, 105, 180); strokeWeight(1.5); 
  for (let i = 0; i < lipIndices.length; i++) {
    let k = face.keypoints[lipIndices[i]];
    vertex(k.x, k.y); 
  }
  endShape(CLOSE); 
}

function startWebcam() {
  hideUI();
  mode = 'webcam';
  video = createCapture(VIDEO);
  video.size(640, 480);
  video.hide();
  faceMesh.detectStart(video, results => { faces = results; });
  userStartAudio();
}

function handleFile(file) {
  if (file.type === 'image') {
    hideUI();
    uploadedImage = loadImage(file.data, () => {
      mode = 'scan';
      uploadedImage.resize(640, 480); 
      faceMesh.detect(uploadedImage, results => { faces = results; });
    });
    userStartAudio();
  }
}

function hideUI() {
  if(btnWebcam) btnWebcam.hide();
  if(fileInput) fileInput.hide();
}