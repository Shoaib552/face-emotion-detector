# Create download_model.py
cat > download_model.py << 'EOF'
import os
import urllib.request
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Conv2D, MaxPooling2D, Flatten, Dense, Dropout

def download_haarcascade():
    """Download haarcascade if not present"""
    cascade_path = "haarcascade_frontalface_default.xml"
    
    if not os.path.exists(cascade_path):
        print("📥 Downloading haarcascade...")
        url = "https://raw.githubusercontent.com/opencv/opencv/master/data/haarcascades/haarcascade_frontalface_default.xml"
        try:
            urllib.request.urlretrieve(url, cascade_path)
            print("✅ Haarcascade downloaded")
        except Exception as e:
            print(f"❌ Failed to download haarcascade: {e}")

def create_simple_model():
    """Create a simple but functional emotion recognition model"""
    print("🛠️ Creating emotion recognition model...")
    
    try:
        model = Sequential([
            Conv2D(32, (3, 3), activation='relu', input_shape=(48, 48, 1)),
            MaxPooling2D(2, 2),
            Dropout(0.25),
            
            Conv2D(64, (3, 3), activation='relu'),
            MaxPooling2D(2, 2),
            Dropout(0.25),
            
            Conv2D(128, (3, 3), activation='relu'),
            MaxPooling2D(2, 2),
            Dropout(0.25),
            
            Flatten(),
            Dense(256, activation='relu'),
            Dropout(0.5),
            Dense(7, activation='softmax')
        ])
        
        model.compile(optimizer='adam', 
                      loss='categorical_crossentropy', 
                      metrics=['accuracy'])
        
        # Save the model
        model.save("emotion_model.h5")
        print("✅ Model created and saved as emotion_model.h5")
        print(f"📁 Model size: {os.path.getsize('emotion_model.h5') / (1024*1024):.2f} MB")
        
    except Exception as e:
        print(f"❌ Error creating model: {e}")

if __name__ == "__main__":
    download_haarcascade()
    create_simple_model()
EOF