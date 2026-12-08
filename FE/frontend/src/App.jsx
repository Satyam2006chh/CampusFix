import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import LoginPage from './pages/LoginPage.jsx';
import StudentRegisterPage from './pages/StudentRegisterPage.jsx';

function PlaceholderPage({ name }) {
  return <div style={{ padding: '32px' }}>{name}</div>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<PlaceholderPage name="Home" />} />
              <Route path="/index.html" element={<Navigate to="/" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/html/login.html" element={<Navigate to="/login" replace />} />
              <Route path="/register" element={<StudentRegisterPage />} />
              <Route path="/html/student_register.html" element={<Navigate to="/register" replace />} />
              <Route path="/student" element={<PlaceholderPage name="Student Dashboard" />} />
              <Route path="/html/student_dashboard.html" element={<Navigate to="/student" replace />} />
              <Route path="/employee" element={<PlaceholderPage name="Employee Dashboard" />} />
              <Route path="/html/employee_dashboard.html" element={<Navigate to="/employee" replace />} />
              <Route path="/dept-head" element={<PlaceholderPage name="Dept Head Dashboard" />} />
              <Route path="/html/dept_head_dashboard.html" element={<Navigate to="/dept-head" replace />} />
              <Route path="/admin" element={<PlaceholderPage name="Admin Dashboard" />} />
              <Route path="/html/admin_dashboard.html" element={<Navigate to="/admin" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
