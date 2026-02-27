import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');
  const [mkey, setMkey] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [error, setError] = useState('');
  
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const endpoint = isLogin ? '/api/login/' : '/api/register/';
    const payload = isLogin 
      ? { email, password }
      : { email, password, role, mkey, roll_number: rollNumber };

    try {
      const response = await axios.post(`http://127.0.0.1:8000${endpoint}`, payload);
      
      if (isLogin) {
        // Save user info to local storage for the hackathon
        localStorage.setItem('user_id', response.data.user_id);
        localStorage.setItem('role', response.data.role);
        
        // Route to the correct dashboard
        if (response.data.role === 'teacher') {
          navigate('/teacher');
        } else {
          navigate('/student');
        }
      } else {
        alert("Account created! Please log in.");
        setIsLogin(true); // Switch to login view
      }
    } catch (err) {
      setError(err.response?.data?.error || "An error occurred");
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-900 text-white">
      <div className="bg-gray-800 p-8 rounded-xl shadow-2xl w-full max-w-md border border-gray-700">
        <h2 className="text-3xl font-bold mb-6 text-center text-blue-400">
          {isLogin ? 'AI Proctor Login' : 'Create Account'}
        </h2>
        
        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded mb-4 text-sm text-center">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input 
            type="email" placeholder="Email address" required
            className="w-full p-3 bg-gray-700 rounded focus:ring-2 focus:ring-blue-500 outline-none"
            value={email} onChange={(e) => setEmail(e.target.value)}
          />
          <input 
            type="password" placeholder="Password" required
            className="w-full p-3 bg-gray-700 rounded focus:ring-2 focus:ring-blue-500 outline-none"
            value={password} onChange={(e) => setPassword(e.target.value)}
          />

          {!isLogin && (
            <>
              <select 
                className="w-full p-3 bg-gray-700 rounded outline-none"
                value={role} onChange={(e) => setRole(e.target.value)}
              >
                <option value="student">I am a Student</option>
                <option value="teacher">I am a Teacher</option>
              </select>

              {role === 'student' && (
                <input 
                  type="text" placeholder="Roll Number (e.g., 2520030124)" required
                  className="w-full p-3 bg-gray-700 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                  value={rollNumber} onChange={(e) => setRollNumber(e.target.value)}
                />
              )}

              {role === 'teacher' && (
                <input 
                  type="password" placeholder="Teacher Master Key (mkey)" required
                  className="w-full p-3 bg-gray-700 border-2 border-yellow-500 rounded focus:ring-2 focus:ring-yellow-400 outline-none"
                  value={mkey} onChange={(e) => setMkey(e.target.value)}
                />
              )}
            </>
          )}

          <button type="submit" className="w-full bg-blue-600 hover:bg-blue-500 p-3 rounded font-bold transition">
            {isLogin ? 'Sign In' : 'Register'}
          </button>
        </form>

        <p className="mt-6 text-center text-gray-400 text-sm">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <span 
            className="text-blue-400 cursor-pointer hover:underline"
            onClick={() => setIsLogin(!isLogin)}
          >
            {isLogin ? "Register here" : "Login here"}
          </span>
        </p>
      </div>
    </div>
  );
};

export default Auth;