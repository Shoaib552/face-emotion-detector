# backend/app.py

import os
from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
import logging
import sys

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# --- Base directory and model path ---
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "emotion_model.h5")

# --- Initialize model as None ---
model = None
EMOTION_LABELS = ["angry", "disgust", "fear", "happy", "sad", "surprise", "neutral"]

def load_emotion_model():
    """Load the emotion model with comprehensive error handling"""
    global model
    
    # Check if model file exists
    if not os.path.exists(MODEL_PATH):
        logger.error(f"❌ Model file not found at: {MODEL_PATH}")
        logger.info("💡 Please run 'python download_model.py' first to create the model")
        return False
    
    try:
        from tensorflow.keras.models import load_model
        logger.info(f"🔄 Loading model from {MODEL_PATH}...")
        model = load_model(MODEL_PATH)
        logger.info("✅ Model loaded successfully")
        
        # Test model prediction with dummy data
        test_input = np.random.random((1, 48, 48, 1)).astype('float32')
        test_pred = model.predict(test_input, verbose=0)
        logger.info(f"🧪 Model test prediction shape: {test_pred.shape}")
        
        return True
        
    except Exception as e:
        logger.error(f"❌ Error loading model: {str(e)}")
        logger.info("💡 Try deleting emotion_model.h5 and running download_model.py again")
        return False

# --- Flask app setup ---
app = Flask(__name__)
CORS(app)

# Import utils after model loading to handle dependencies
try:
    from utils import decode_base64_image, detect_faces, preprocess_for_emotion
    utils_available = True
except ImportError as e:
    logger.error(f"❌ Utils import error: {e}")
    utils_available = False

# Load model when app starts
model_loaded = load_emotion_model()

@app.route("/")
def home():
    return jsonify({
        "message": "Emotion Sense API",
        "status": "running",
        "model_loaded": model_loaded,
        "utils_available": utils_available
    })

@app.route("/health", methods=["GET"])
def health_check():
    """Health check endpoint"""
    return jsonify({
        "status": "healthy" if model_loaded else "model_not_loaded",
        "model_loaded": model_loaded,
        "utils_available": utils_available
    })

# --- API endpoint for emotion prediction ---
@app.route("/predict", methods=["POST"])
def predict():
    # Check if model is loaded
    if not model_loaded:
        return jsonify({
            "error": "Model not loaded", 
            "message": "Please run download_model.py first to create the model"
        }), 503
    
    if not utils_available:
        return jsonify({
            "error": "Utils not available",
            "message": "Required utilities failed to load"
        }), 503

    data = request.get_json()
    if not data or "image" not in data:
        return jsonify({"error": "No image data provided"}), 400

    try:
        img_bgr = decode_base64_image(data["image"])
    except Exception as e:
        return jsonify({"error": "Invalid image data", "details": str(e)}), 400

    try:
        faces = detect_faces(img_bgr)
        results = []

        if len(faces) == 0:
            return jsonify({"faces": [], "message": "No faces detected"})

        for (x, y, w, h) in faces:
            pad = int(0.1 * w)
            x0, y0 = max(0, x - pad), max(0, y - pad)
            x1, y1 = min(img_bgr.shape[1], x + w + pad), min(img_bgr.shape[0], y + h + pad)
            face_crop = img_bgr[y0:y1, x0:x1]

            input_arr = preprocess_for_emotion(face_crop, target_size=(48, 48))
            preds = model.predict(input_arr, verbose=0)  # verbose=0 to reduce logs
            class_idx = int(np.argmax(preds))
            confidence = float(np.max(preds))
            emotion = EMOTION_LABELS[class_idx]

            results.append({
                "bbox": [int(x0), int(y0), int(x1 - x0), int(y1 - y0)],
                "emotion": emotion,
                "confidence": confidence
            })

        return jsonify({
            "faces": results,
            "count": len(results)
        })
    
    except Exception as e:
        logger.error(f"❌ Prediction error: {str(e)}")
        return jsonify({"error": "Prediction failed", "details": str(e)}), 500

# --- Run Flask app ---
if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    logger.info(f"🚀 Starting Emotion Sense API on port {port}")
    logger.info(f"📊 Model loaded: {model_loaded}")
    logger.info(f"🔧 Utils available: {utils_available}")
    
    app.run(host="0.0.0.0", port=port, debug=True)


    # backend/app.py (add this new route)

@app.route("/predict-upload", methods=["POST"])
def predict_upload():
    """Handle image file uploads for emotion detection"""
    # Check if model is loaded
    if not model_loaded:
        return jsonify({
            "error": "Model not loaded", 
            "message": "Please run download_model.py first to create the model"
        }), 503
    
    if not utils_available:
        return jsonify({
            "error": "Utils not available",
            "message": "Required utilities failed to load"
        }), 503

    # Check if the post request has the file part
    if 'file' not in request.files:
        return jsonify({"error": "No file provided"}), 400
    
    file = request.files['file']
    
    # If user does not select file, browser also submits an empty part without filename
    if file.filename == '':
        return jsonify({"error": "No file selected"}), 400
    
    if file:
        try:
            # Read image file
            file_bytes = file.read()
            
            # Convert to base64 for compatibility with existing utils
            import base64
            image_b64 = base64.b64encode(file_bytes).decode('utf-8')
            data_url = f"data:{file.content_type};base64,{image_b64}"
            
            # Use existing image processing pipeline
            img_bgr = decode_base64_image(data_url)
            
            # Detect faces and predict emotions
            faces = detect_faces(img_bgr)
            results = []

            if len(faces) == 0:
                return jsonify({"faces": [], "message": "No faces detected in the uploaded image"})

            for (x, y, w, h) in faces:
                pad = int(0.1 * w)
                x0, y0 = max(0, x - pad), max(0, y - pad)
                x1, y1 = min(img_bgr.shape[1], x + w + pad), min(img_bgr.shape[0], y + h + pad)
                face_crop = img_bgr[y0:y1, x0:x1]

                input_arr = preprocess_for_emotion(face_crop, target_size=(48, 48))
                preds = model.predict(input_arr, verbose=0)
                class_idx = int(np.argmax(preds))
                confidence = float(np.max(preds))
                emotion = EMOTION_LABELS[class_idx]

                results.append({
                    "bbox": [int(x0), int(y0), int(x1 - x0), int(y1 - y0)],
                    "emotion": emotion,
                    "confidence": confidence
                })

            return jsonify({
                "faces": results,
                "count": len(results),
                "image_size": f"{img_bgr.shape[1]}x{img_bgr.shape[0]}"
            })
        
        except Exception as e:
            logger.error(f"❌ Upload prediction error: {str(e)}")
            return jsonify({"error": "Image processing failed", "details": str(e)}), 500

    return jsonify({"error": "Invalid file"}), 400