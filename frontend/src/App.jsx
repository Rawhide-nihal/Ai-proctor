import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Auth from './Auth';
import StudentPortal from './StudentPortal';
import TeacherDashboard from './TeacherDashboard';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Default route is the login screen */}
        <Route path="/" element={<Auth />} />
        
        {/* The Portals */}
        <Route path="/student" element={<StudentPortal />} />
        <Route path="/teacher" element={<TeacherDashboard />} />
        
        {/* Catch-all redirects back to login */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;