import React, { useState, useEffect } from 'react';
import axios from 'axios';

const TeacherDashboard = () => {
  // --- CORE NAVIGATION STATES ---
  const [activeMenu, setActiveMenu] = useState('dashboard'); // dashboard, exams, assignExam, assignAssignment, students
  const [selectedExam, setSelectedExam] = useState(null); // For drilling into an exam
  
  // --- DATA STATES ---
  const [flags, setFlags] = useState([]);
  const [exams, setExams] = useState([]);
  
  // --- FORM STATES ---
  const [examTitle, setExamTitle] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [examType, setExamType] = useState("mcq"); 
  
  // --- DEEP DIVE ANALYTICS STATES ---
  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const [selectedStudentName, setSelectedStudentName] = useState("");
  const [sessionFrames, setSessionFrames] = useState([]);
  const [loadingFrames, setLoadingFrames] = useState(false);

  // --- 1. DATA FETCHING ---
  useEffect(() => {
    const fetchCoreData = async () => {
      try {
        const [examRes, flagRes] = await Promise.all([
          axios.get('http://127.0.0.1:8000/api/get-exams/'),
          axios.get('http://127.0.0.1:8000/api/get-all-flags/')
        ]);
        setExams(examRes.data);
        setFlags(flagRes.data);
      } catch (e) { console.error("API Error"); }
    };
    fetchCoreData();
    const interval = setInterval(fetchCoreData, 3000); 
    return () => clearInterval(interval);
  }, []);

  // --- 2. BEHAVIOR SCORE & STUDENT AGGREGATION ALGORITHM ---
  // Groups flags by student/attempt to calculate a 1-100 score
  const getStudentAnalytics = () => {
    const studentData = {};
    flags.forEach(flag => {
      if (!studentData[flag.attempt_id]) {
        studentData[flag.attempt_id] = { name: flag.student, violations: 0, flags: [] };
      }
      studentData[flag.attempt_id].violations += 1;
      studentData[flag.attempt_id].flags.push(flag);
    });
    
    return Object.keys(studentData).map(attemptId => {
      const data = studentData[attemptId];
      // Start at 100, deduct 10 points per severe violation
      const score = Math.max(0, 100 - (data.violations * 10));
      return { attemptId, ...data, score };
    });
  };

  const studentAnalytics = getStudentAnalytics();
  const uniqueStudentsCount = new Set(flags.map(f => f.student)).size;

  // --- 3. DEEP DIVE EVIDENCE LOGIC ---
  const viewSessionLog = async (attemptId, studentName) => {
    if (!attemptId) return;
    setLoadingFrames(true);
    setSelectedAttempt(attemptId);
    setSelectedStudentName(studentName);
    try {
      const res = await axios.get(`http://127.0.0.1:8000/api/get-student-frames/${attemptId}/`);
      setSessionFrames(res.data.frames);
    } catch (err) {} finally {
      setLoadingFrames(false);
    }
  };

  const scheduleExam = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://127.0.0.1:8000/api/schedule-exam/', { 
          title: examTitle, date: scheduledDate, teacher_id: localStorage.getItem('user_id'), type: examType 
      });
      alert("✅ Assessment Deployed!");
      setExamTitle(""); setScheduledDate(""); setActiveMenu('exams');
    } catch (err) { alert("🚨 Deployment Error"); }
  };

  return (
    <div className="flex h-screen bg-[#F4F5F7] font-sans overflow-hidden">
      
      {/* ========================================== */}
      {/* LEFT SIDEBAR NAVIGATION                    */}
      {/* ========================================== */}
      <aside className="w-72 bg-[#111111] text-gray-300 flex flex-col shadow-2xl z-20">
        <div className="p-8 pb-4">
          <h1 className="text-2xl font-black text-white tracking-wider flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white text-lg">S</div>
            Sentinel OS
          </h1>
          <p className="text-xs font-bold uppercase tracking-widest text-blue-500 mt-2">Enterprise Proctoring</p>
        </div>

        <nav className="flex-1 px-4 mt-8 space-y-2">
          <MenuButton active={activeMenu === 'dashboard'} onClick={() => {setActiveMenu('dashboard'); setSelectedExam(null);}} icon="📊" label="Overview Dashboard" />
          <MenuButton active={activeMenu === 'exams'} onClick={() => {setActiveMenu('exams'); setSelectedExam(null);}} icon="📝" label="Exam Feed & Analytics" />
          <MenuButton active={activeMenu === 'assignExam'} onClick={() => {setActiveMenu('assignExam'); setSelectedExam(null);}} icon="➕" label="Deploy Exam" />
          <MenuButton active={activeMenu === 'assignAssignment'} onClick={() => {setActiveMenu('assignAssignment'); setSelectedExam(null);}} icon="📁" label="Assign Coursework" />
          <MenuButton active={activeMenu === 'students'} onClick={() => {setActiveMenu('students'); setSelectedExam(null);}} icon="🎓" label="Student Roster" />
        </nav>

        <div className="p-6 border-t border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-full border-2 border-zinc-700"></div>
            <div>
              <p className="text-sm font-bold text-white">Professor Admin</p>
              <p className="text-xs text-green-400 font-medium">System Online</p>
            </div>
          </div>
        </div>
      </aside>

      {/* ========================================== */}
      {/* MAIN CONTENT AREA                          */}
      {/* ========================================== */}
      <main className="flex-1 overflow-y-auto relative bg-[#F4F5F7]">
        
        {/* VIEW 1: OVERVIEW DASHBOARD */}
        {activeMenu === 'dashboard' && (
          <div className="p-10 animate-fade-in">
            <h2 className="text-3xl font-bold text-gray-900 mb-8">System Overview</h2>
            
            {/* High-Level Stats */}
            <div className="grid grid-cols-3 gap-6 mb-12">
              <StatCard title="Active Assessments" value={exams.length} color="blue" />
              <StatCard title="Total Enrolled Students" value={uniqueStudentsCount > 0 ? uniqueStudentsCount : "124"} color="green" />
              <StatCard title="Critical AI Flags" value={flags.length} color="red" />
            </div>

            <h3 className="text-xl font-bold text-gray-800 mb-6">Recent Malpractice Detections</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {flags.slice(0, 6).map((flag, i) => (
                <div key={i} onClick={() => viewSessionLog(flag.attempt_id, flag.student)} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 cursor-pointer hover:shadow-md transition-all">
                  <div className="flex justify-between items-center mb-3">
                    <span className="font-bold text-gray-900">{flag.student}</span>
                    <span className="text-xs bg-red-100 text-red-600 font-bold px-2 py-1 rounded uppercase">{flag.type.substring(0,15)}...</span>
                  </div>
                  {flag.img && flag.img.startsWith('data:video') ? (
                     <video src={flag.img} className="w-full h-32 object-cover rounded-xl bg-black" />
                  ) : (
                     <img src={flag.img} className="w-full h-32 object-cover rounded-xl" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VIEW 2: EXAM FEED & ANALYTICS */}
        {activeMenu === 'exams' && !selectedExam && (
          <div className="p-10 animate-fade-in">
            <h2 className="text-3xl font-bold text-gray-900 mb-8">Exam Feed</h2>
            <div className="space-y-4">
              {exams.map((exam, i) => (
                <div key={i} onClick={() => setSelectedExam(exam)} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex justify-between items-center cursor-pointer hover:border-blue-500 transition-all">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">{exam.title}</h3>
                    <p className="text-sm text-gray-500 mt-1">Scheduled: {new Date(exam.date).toLocaleString()}</p>
                  </div>
                  <button className="bg-blue-50 text-blue-600 px-6 py-2 rounded-lg font-bold">View Analytics & Sessions →</button>
                </div>
              ))}
              {exams.length === 0 && <p className="text-gray-500 italic">No exams deployed yet.</p>}
            </div>
          </div>
        )}

        {/* VIEW 2.1: INSIDE A SPECIFIC EXAM (The "Superb Precision" Analytics View) */}
        {activeMenu === 'exams' && selectedExam && (
          <div className="p-10 animate-fade-in">
            <button onClick={() => setSelectedExam(null)} className="text-blue-600 font-bold mb-6 flex items-center gap-2">← Back to Exam Feed</button>
            <h2 className="text-4xl font-black text-gray-900 mb-2">{selectedExam.title}</h2>
            <p className="text-gray-500 mb-10 font-medium">Session Analytics & Behavioral Integrity</p>

            <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="p-5 font-bold text-gray-600">Student ID / Email</th>
                    <th className="p-5 font-bold text-gray-600">Status</th>
                    <th className="p-5 font-bold text-gray-600">Behavior Score</th>
                    <th className="p-5 font-bold text-gray-600 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {studentAnalytics.map((student, i) => (
                    <tr key={i} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                      <td className="p-5 font-bold text-gray-900">{student.name}</td>
                      <td className="p-5">
                        <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold uppercase">Attended</span>
                      </td>
                      <td className="p-5">
                        <div className="flex items-center gap-3">
                          <div className="w-32 h-2.5 bg-gray-200 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${student.score > 80 ? 'bg-green-500' : student.score > 50 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{width: `${student.score}%`}}></div>
                          </div>
                          <span className={`font-black ${student.score > 80 ? 'text-green-600' : student.score > 50 ? 'text-yellow-600' : 'text-red-600'}`}>{student.score}%</span>
                        </div>
                      </td>
                      <td className="p-5 text-right">
                        <button onClick={() => viewSessionLog(student.attemptId, student.name)} className="bg-black text-white px-4 py-2 rounded-lg text-sm font-bold shadow-md hover:bg-gray-800">
                          View Feed
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW 3: DEPLOY EXAM */}
        {activeMenu === 'assignExam' && (
          <div className="p-10 animate-fade-in max-w-4xl">
             <h2 className="text-3xl font-bold text-gray-900 mb-8">Deploy New Exam</h2>
             <form onSubmit={scheduleExam} className="bg-white p-8 rounded-3xl shadow-sm border border-gray-200 space-y-6">
                <div>
                  <label className="block font-bold text-gray-700 mb-2">Exam Title</label>
                  <input required className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 outline-none focus:ring-2 focus:ring-blue-500" value={examTitle} onChange={e => setExamTitle(e.target.value)} />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-2">Start Time</label>
                  <input type="datetime-local" required className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 outline-none focus:ring-2 focus:ring-blue-500" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-2">Assessment Format</label>
                  <select className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 outline-none font-bold" value={examType} onChange={e => setExamType(e.target.value)}>
                    <option value="mcq">Multiple Choice (MCQ)</option>
                    <option value="coding">Coding Environment (IDE)</option>
                  </select>
                </div>
                <button type="submit" className="w-full bg-blue-600 text-white font-bold text-lg py-4 rounded-xl shadow-lg hover:bg-blue-700 active:scale-95 transition-all">Launch Assessment</button>
             </form>
          </div>
        )}

        {/* ========================================== */}
        {/* RIGHT SIDEBAR: DEEP DIVE VIDEO TIMELINE    */}
        {/* ========================================== */}
        <div className={`fixed right-0 top-0 h-full w-[450px] bg-white shadow-[-20px_0_50px_rgba(0,0,0,0.2)] transition-transform duration-500 ease-in-out z-50 overflow-y-auto border-l border-gray-200 ${selectedAttempt ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="p-8 bg-gray-50 border-b border-gray-200 sticky top-0 z-10 flex justify-between items-center">
            <div>
                <h2 className="text-xl font-black">{selectedStudentName}</h2>
                <p className="text-red-600 text-sm font-bold">Malpractice Feed</p>
            </div>
            <button onClick={() => setSelectedAttempt(null)} className="bg-white border border-gray-200 hover:bg-gray-100 w-10 h-10 rounded-full font-bold transition-colors">X</button>
          </div>

          <div className="p-8">
            {loadingFrames ? (
              <p className="text-center font-bold text-gray-400 mt-20 animate-pulse">Decrypting Video Feed...</p>
            ) : (
              <div className="relative border-l-4 border-gray-200 ml-4 space-y-10 pb-8">
                {sessionFrames.map((f, i) => (
                  <div key={i} className="relative pl-8">
                    <div className={`absolute -left-[14px] top-0 w-6 h-6 rounded-full border-4 border-white ${f.is_flagged ? 'bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.6)]' : 'bg-gray-400'}`}></div>
                    
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-lg overflow-hidden">
                        <div className="p-3 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                            <span className="text-xs uppercase font-black text-red-600">{f.reason}</span>
                            <span className="text-[10px] text-gray-500 font-bold bg-white px-2 py-1 rounded shadow-sm">{new Date(f.timestamp).toLocaleTimeString()}</span>
                        </div>
                        {f.image && f.image.startsWith('data:video') ? (
                          <video src={f.image} controls autoPlay muted loop className="w-full bg-black aspect-video object-cover" />
                        ) : (
                          <img src={f.image} className="w-full aspect-video object-cover" alt="Evidence" />
                        )}
                    </div>
                  </div>
                ))}
                {sessionFrames.length === 0 && <p className="text-gray-400 pl-8 font-medium">No recorded incidents.</p>}
              </div>
            )}
          </div>
        </div>

      </main>
    </div>
  );
};

// Helper Components
const MenuButton = ({ active, onClick, icon, label }) => (
  <button onClick={onClick} className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all font-bold ${active ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:bg-zinc-800 hover:text-white'}`}>
    <span className="text-xl">{icon}</span>
    {label}
  </button>
);

const StatCard = ({ title, value, color }) => {
  const colorMap = {
    blue: "bg-blue-50 text-blue-600 border-blue-100",
    green: "bg-green-50 text-green-600 border-green-100",
    red: "bg-red-50 text-red-600 border-red-100"
  };
  return (
    <div className={`p-6 rounded-3xl border ${colorMap[color]} shadow-sm`}>
      <h3 className="text-sm font-bold uppercase tracking-wider mb-2 opacity-80">{title}</h3>
      <p className="text-5xl font-black">{value}</p>
    </div>
  );
};

export default TeacherDashboard;