import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './App.css';
import Login from './components/Login';
import Register from './components/Register';
import Home from './components/Home';
import AdminPanel from './components/AdminPanel';
import Contact from './components/Contact';
import ScriptDetail from './components/ScriptDetail';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    
    if (token && userData) {
      setIsAuthenticated(true);
      setUser(JSON.parse(userData));
    }
    
    setLoading(false);
  }, []);

  const handleLogin = (token, userData) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setIsAuthenticated(true);
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setIsAuthenticated(false);
    setUser(null);
  };

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <div className="app">
        <nav className="navbar navbar-expand-lg navbar-dark">
          <div className="container">
            <a className="navbar-brand" href="/">
              <i className="bi bi-code-slash"></i> RMODZ Script Hub
            </a>
            <button
              className="navbar-toggler"
              type="button"
              data-bs-toggle="collapse"
              data-bs-target="#navbarNav"
            >
              <span className="navbar-toggler-icon"></span>
            </button>
            <div className="collapse navbar-collapse" id="navbarNav">
              <ul className="navbar-nav ms-auto">
                <li className="nav-item">
                  <a className="nav-link" href="/">
                    <i className="bi bi-house"></i> Home
                  </a>
                </li>
                <li className="nav-item">
                  <a className="nav-link" href="/contact">
                    <i className="bi bi-people"></i> Contact
                  </a>
                </li>
                {isAuthenticated ? (
                  <>
                    {user.role === 'admin' && (
                      <li className="nav-item">
                        <a className="nav-link" href="/admin">
                          <i className="bi bi-gear"></i> Admin
                        </a>
                      </li>
                    )}
                    <li className="nav-item">
                      <span className="nav-link">
                        <i className="bi bi-person"></i> {user.username}
                      </span>
                    </li>
                    <li className="nav-item">
                      <button className="btn btn-outline-light btn-sm" onClick={handleLogout}>
                        <i className="bi bi-box-arrow-right"></i> Logout
                      </button>
                    </li>
                  </>
                ) : (
                  <>
                    <li className="nav-item">
                      <a className="nav-link" href="/login">
                        <i className="bi bi-box-arrow-in-right"></i> Login
                      </a>
                    </li>
                    <li className="nav-item">
                      <a className="nav-link" href="/register">
                        <i className="bi bi-person-plus"></i> Register
                      </a>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>
        </nav>

        <Routes>
          <Route path="/" element={<Home user={user} />} />
          <Route
            path="/login"
            element={
              isAuthenticated ? (
                <Navigate to="/" />
              ) : (
                <Login onLogin={handleLogin} />
              )
            }
          />
          <Route
            path="/register"
            element={
              isAuthenticated ? (
                <Navigate to="/" />
              ) : (
                <Register onRegister={handleLogin} />
              )
            }
          />
          <Route
            path="/admin"
            element={
              isAuthenticated && user.role === 'admin' ? (
                <AdminPanel user={user} />
              ) : (
                <Navigate to="/" />
              )
            }
          />
          <Route path="/contact" element={<Contact />} />
          <Route path="/script/:id" element={<ScriptDetail user={user} />} />
        </Routes>

        <footer className="footer">
          <div className="container">
            <p>&copy; 2026 RMODZ Script Hub. All rights reserved.</p>
          </div>
        </footer>
      </div>
    </Router>
  );
}

export default App;
