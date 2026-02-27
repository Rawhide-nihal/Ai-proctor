import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';

const StudentPortal = () => {
  const [exams, setExams] = useState([]);
  const [view, setView] = useState('dashboard');
  const [attemptId, setAttemptId] = useState(null);
  const [warning, setWarning] = useState(null);
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null); // Holds the actual media stream for recording
  
  // High-Precision Trackers
  const isRecordingEvidence = useRef(false);
  const audioVolume = useRef(0);
  
  // The 5-Strike Counter Dictionary
  const strikes = useRef({
    eye_movement: 0,
    looking_down: 0,
    mouth_open: 0
  });

  const studentName = localStorage.getItem('name') || "Student";
  const studentId = localStorage.getItem('user_id');

  // --- RECORD VIDEO EVIDENCE ---
  const triggerVideoUpload = (seconds, reason) => {
    if (isRecordingEvidence.current || !streamRef.current) return;
    isRecordingEvidence.current = true;
    
    // Warn the student out loud
    if ('speechSynthesis' in window) {
       window.speechSynthesis.speak(new SpeechSynthesisUtterance(`Violation recorded: ${reason}`));
    }
    setWarning(`RECORDING EVIDENCE: ${reason}`);

    const recorder = new MediaRecorder(streamRef.current, { mimeType: 'video/webm' });
    const chunks = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = () => {
            // Upload the .webm video file to Django
            axios.post('http://127.0.0.1:8000/api/save-evidence/', { 
                attempt_id: attemptId, 
                video_data: reader.result, 
                reason: reason 
            });
            isRecordingEvidence.current = false;
            setWarning(null); // Clear warning after upload
        };
    };
    
    recorder.start();
    // Stop recording after 3 or 5 seconds
    setTimeout(() => recorder.stop(), seconds * 1000);
  };

  useEffect(() => {
    // ... (Keep your fetchExams and handleStartExam logic here)
    const fetchExams = async () => {
      const res = await axios.get('http://127.0.0.1:8000/api/get-exams/');
      setExams(res.data);
    };
    fetchExams();
  }, []);

  const handleStartExam = async (examId) => {
    const res = await axios.post('http://127.0.0.1:8000/api/start-exam/', { student_id: studentId, exam_id: examId, status: "ongoing" });
    setAttemptId(res.data.attempt_id);
    setView('exam'); 
  };

  // --- DYNAMIC AI TRACKER ---
  useEffect(() => {
    if (view === 'exam') {
      navigator.mediaDevices.getUserMedia({ video: true, audio: true })
        .then(stream => { 
          streamRef.current = stream; // Save stream for the MediaRecorder
          if(videoRef.current) videoRef.current.srcObject = stream; 
          
          // Audio Analyzer for True Voice Detection
          const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          const analyzer = audioCtx.createAnalyser();
          const microphone = audioCtx.createMediaStreamSource(stream);
          microphone.connect(analyzer);
          analyzer.fftSize = 256;
          const dataArray = new Uint8Array(analyzer.frequencyBinCount);
          
          const getAudioLevel = () => {
            analyzer.getByteFrequencyData(dataArray);
            let sum = 0;
            for(let i=0; i<dataArray.length; i++) sum += dataArray[i];
            audioVolume.current = sum / dataArray.length; // Live volume score
            requestAnimationFrame(getAudioLevel);
          };
          getAudioLevel();
        });

      // Send frames to backend to calculate logic
      const interval = setInterval(() => {
        if (videoRef.current && canvasRef.current && attemptId && !isRecordingEvidence.current) {
          const canvas = canvasRef.current;
          canvas.width = videoRef.current.videoWidth;
          canvas.height = videoRef.current.videoHeight;
          canvas.getContext('2d').drawImage(videoRef.current, 0, 0);
          
          // Send a low-res frame just for analysis (fast)
          const base64Img = canvas.toDataURL('image/jpeg', 0.4);

          axios.post('http://127.0.0.1:8000/api/analyze-frame/', {
            image: base64Img,
            audio_level: audioVolume.current
          }).then(res => {
            const ai = res.data;
            
            // 1. HEAVY DETECTIONS (Instant 5-Second Video)
            if (ai.phone_detected) {
                triggerVideoUpload(5, "Mobile Phone Detected");
            } 
            else if (ai.face_missing && audioVolume.current > 40) {
                triggerVideoUpload(5, "Talking detected while away from screen");
            }
            else if (ai.face_missing) {
                strikes.current.looking_down += 2; // Penalize heavily
                if (strikes.current.looking_down >= 5) {
                    triggerVideoUpload(3, "Student missing from frame");
                    strikes.current.looking_down = 0;
                }
            }
            // 2. TRUE TALKING (Lips moving + Audio heard)
            else if (ai.lips_moving && audioVolume.current > 35) {
                triggerVideoUpload(5, "Communication / Talking Detected");
            }
            // 3. SUSPICIOUS EYE TRACKING (5 Strikes = 3s Video)
            else if (ai.eyes_darting) {
                strikes.current.eye_movement += 1;
                if (strikes.current.eye_movement >= 5) {
                    triggerVideoUpload(3, "Suspicious Eye Movement (Copying)");
                    strikes.current.eye_movement = 0; // Reset
                }
            }
          });
        }
      }, 1000); // Check every 1 second

      return () => clearInterval(interval);
    }
  }, [view, attemptId]);

  if (view === 'exam') {
    return (
      <div className="min-h-screen bg-[#050505] text-white p-10 flex flex-col items-center justify-center font-sans">
        <div className="w-full max-w-4xl">
           <h1 className="text-3xl font-black mb-4">Precision Video Proctoring</h1>
          <div className={`relative rounded-3xl overflow-hidden border-4 transition-all duration-300 ${isRecordingEvidence.current ? 'border-red-600 shadow-[0_0_50px_rgba(220,38,38,0.4)]' : 'border-zinc-800'}`}>
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover transform scale-x-[-1]" />
            <canvas ref={canvasRef} className="hidden" />
            
            {/* Recording Indicator Overlay */}
            {isRecordingEvidence.current && (
                <div className="absolute top-4 right-4 bg-red-600 text-white px-4 py-2 rounded-full flex items-center gap-2 font-bold animate-pulse">
                    <div className="w-3 h-3 bg-white rounded-full"></div> REC
                </div>
            )}
          </div>
          {warning && <div className="mt-8 bg-red-600 px-8 py-5 rounded-2xl font-bold text-xl text-center">{warning}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-10 flex flex-col items-center">
      <h1 className="text-4xl font-bold mb-10 text-black">Welcome, {studentName}</h1>
      {exams.map((exam, i) => (
        <button key={i} onClick={() => handleStartExam(exam.id)} className="bg-black text-white px-8 py-4 rounded-2xl font-bold text-xl hover:scale-105 transition-all">
          Enter Exam Room
        </button>
      ))}
    </div>
  );
};
export default StudentPortal;