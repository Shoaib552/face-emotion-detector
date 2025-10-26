# backend/utils.py
import cv2
import numpy as np
from PIL import Image
import io
import base64

# load face cascade path relative to this file
import os
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CASCADE_PATH = os.path.join(BASE_DIR, "haarcascade_frontalface_default.xml")
face_cascade = cv2.CascadeClassifier(CASCADE_PATH)


def decode_base64_image(data_url):
    """
    Expects a data URL like "data:image/png;base64,...."
    Returns a NumPy BGR image.
    """
    if "," in data_url:
        header, encoded = data_url.split(",", 1)
    else:
        encoded = data_url
    image_bytes = base64.b64decode(encoded)
    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    np_img = np.array(image)[:, :, ::-1]  # RGB->BGR
    return np_img


def detect_faces(img_bgr):
    """
    Detects faces and returns a list of bounding boxes (x, y, w, h)
    """
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(48, 48))
    return faces


def preprocess_for_emotion(face_bgr, target_size=(48, 48)):
    """
    Convert face crop to the input format expected by typical FER models:
    - grayscale
    - resize to target_size
    - normalize 0-1
    - expand dims to (1, h, w, 1)
    """
    gray = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2GRAY)
    resized = cv2.resize(gray, target_size)
    normalized = resized.astype("float32") / 255.0
    # shape -> (1, h, w, 1)
    return np.expand_dims(normalized, axis=(0, -1))
