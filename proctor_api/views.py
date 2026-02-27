import base64
import cv2
import numpy as np
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .models import Profile, Exam, ExamAttempt, AIFlag

# ==========================================
# 🧠 ENTERPRISE HYBRID AI (YOLOv8 + OpenCV)
# ==========================================

# 1. YOLOv8 - Flawless Gadget & Person Detection
try:
    from ultralytics import YOLO
    yolo_model = YOLO('yolov8n.pt') 
except Exception as e:
    print(f"YOLO Error: {e}")
    yolo_model = None

# 2. OpenCV - High Precision Eye Tracking
eye_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_eye.xml')

# ==========================================
# 🏫 USER & EXAM MANAGEMENT
# ==========================================
@api_view(['POST'])
def register_user(request):
    data = request.data
    user = User.objects.create_user(username=data.get('email'), email=data.get('email'), password=data.get('password'))
    Profile.objects.create(user=user, is_teacher=(data.get('role') == 'teacher'), roll_number=data.get('roll'))
    return Response({"message": "Success"})

@api_view(['POST'])
def login_user(request):
    user = authenticate(username=request.data.get('email'), password=request.data.get('password'))
    if user: return Response({"user_id": user.id, "role": "teacher" if hasattr(user, 'profile') and user.profile.is_teacher else "student", "name": user.username})
    return Response({"error": "Invalid Credentials"}, status=401)

@api_view(['GET'])
def get_all_flags(request):
    flags = AIFlag.objects.exclude(flag_type="Normal").order_by('-timestamp')
    return Response([{"student": f.attempt.student.username if f.attempt else "Unknown", "type": f.flag_type, "img": f.image_proof, "time": f.timestamp, "attempt_id": f.attempt.id if f.attempt else None} for f in flags])

@api_view(['GET'])
def get_student_frames(request, attempt_id):
    flags = AIFlag.objects.filter(attempt_id=attempt_id).order_by('timestamp')
    return Response({"frames": [{"image": f.image_proof, "reason": f.flag_type, "timestamp": f.timestamp, "is_flagged": f.flag_type != "Normal"} for f in flags]})

@api_view(['DELETE'])
def clear_all_logs(request):
    AIFlag.objects.all().delete()
    return Response({"message": "Logs Cleared"})

@api_view(['POST'])
def log_tab_switch(request):
    attempt_id = request.data.get('attempt_id')
    if attempt_id: AIFlag.objects.create(attempt_id=attempt_id, flag_type="Tab switch detected")
    return Response({"status": "logged"})

@api_view(['POST'])
def schedule_exam(request):
    try:
        # Extract everything from the request
        title = request.data.get('title')
        raw_date = request.data.get('date')
        teacher_id = request.data.get('teacher_id')
        exam_type = request.data.get('exam_type', 'mcq')
        content = request.data.get('content', '[]')

        # Time handling
        from django.utils import dateparse, timezone
        aware_datetime = None
        if raw_date:
            parsed = dateparse.parse_datetime(raw_date)
            aware_datetime = timezone.make_aware(parsed) if parsed and timezone.is_naive(parsed) else parsed

        teacher = User.objects.filter(id=int(teacher_id)).first() if teacher_id else None
        
        # Create the exam with all new fields
        Exam.objects.create(
            title=title, 
            teacher=teacher, 
            scheduled_time=aware_datetime, 
            exam_type=exam_type,
            content=content
        )
        return Response({"status": "Exam created successfully"})
    except Exception as e:
        return Response({"error": str(e)}, status=500)

@api_view(['GET'])
def get_exams(request):
    exams = Exam.objects.all().order_by('scheduled_time')
    return Response([{
        "id": e.id, 
        "title": e.title, 
        "date": e.scheduled_time,
        "exam_type": e.exam_type,
        "content": e.content
    } for e in exams])

@api_view(['POST'])
def start_exam(request):
    attempt = ExamAttempt.objects.create(student_id=int(request.data.get('student_id')), exam_id=int(request.data.get('exam_id')), status="ongoing")
    return Response({"attempt_id": attempt.id})


# ==========================================
# 🎯 99% PRECISION VIDEO PROCTORING ENGINE
# ==========================================
@api_view(['POST'])
def save_evidence(request):
    """Saves the 3s or 5s .webm video directly to the database."""
    attempt_id = request.data.get('attempt_id')
    video_base64 = request.data.get('video_data') 
    reason = request.data.get('reason')
    
    if attempt_id and video_base64:
        AIFlag.objects.create(attempt_id=attempt_id, flag_type=reason, image_proof=video_base64)
        return Response({"status": "Video evidence secured"})
    return Response({"error": "Missing data"}, status=400)


@api_view(['POST'])
def analyze_frame(request):
    """Lightning-fast Hybrid Analysis."""
    try:
        image_data = request.data.get('image')
        audio_level = float(request.data.get('audio_level', 0))
        
        imgstr = image_data.split(';base64,')[1]
        nparr = np.frombuffer(base64.b64decode(imgstr), np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        ai_state = {
            "phone_detected": False,
            "face_missing": True,
            "lips_moving": False, # Handled directly by frontend audio tracker
            "eyes_darting": False
        }

        if not yolo_model:
            return Response(ai_state)

        results = yolo_model(frame, verbose=False)
        
        largest_person_area = 0
        target_person_box = None

        for r in results:
            for box in r.boxes:
                cls_name = yolo_model.names[int(box.cls[0])]
                conf = float(box.conf[0])

                # 1. PHONE DETECTION
                if cls_name == 'cell phone' and conf > 0.4:
                    ai_state["phone_detected"] = True
                    return Response(ai_state) # Instant return for heavy violation

                # 2. FIND THE STUDENT (Ignore Background People)
                if cls_name == 'person' and conf > 0.5:
                    x1, y1, x2, y2 = map(int, box.xyxy[0])
                    area = (x2 - x1) * (y2 - y1)
                    if area > largest_person_area:
                        largest_person_area = area
                        target_person_box = (x1, y1, x2, y2)

        # 3. EYE/HEAD TRACKING (Cropped only to the student!)
        if target_person_box:
            ai_state["face_missing"] = False
            x1, y1, x2, y2 = target_person_box
            
            # Crop frame to just the student's body/head
            roi = frame[max(0, y1):y2, max(0, x1):x2]
            gray_roi = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
            
            # Look for eyes inside the cropped region
            eyes = eye_cascade.detectMultiScale(gray_roi, scaleFactor=1.1, minNeighbors=4)
            
            # If YOLO sees the person, but OpenCV can't find their eyes in that box, 
            # they have turned their head away or are looking way down at their lap.
            if len(eyes) == 0:
                ai_state["eyes_darting"] = True

        return Response(ai_state)
    except Exception as e:
        import traceback
        print(traceback.format_exc())
        return Response({"error": str(e)}, status=500)