
import { useEffect, useState } from "react";
import {
  GraduationCap,
  UserRound,
  LockKeyhole,
  Eye,
  EyeOff,
  Target,
  ChartNoAxesColumnIncreasing,
  Trophy,
  ArrowRight,
  Sparkles
} from "lucide-react";

import "./App.css";
import Dashboard from "./Dashboard";
import {
  registerStudent,
  loginStudent,
  getCurrentUser,
  logoutStudent
} from "./auth";

function CampusIllustration() {
  return (
    <div className="campus-art">
      <img
        src="/MIT-WPU.jpg"
        alt="MIT-WPU Campus"
        className="campus-photo"
      />
      <div className="campus-overlay" />
      <div className="campus-caption">M I T – W P U</div>
    </div>
  );
}

function BrandLogo() {
  return (
    <div className="brand-logo">
      <div className="logo-art">
        <GraduationCap size={76} strokeWidth={1.8} />
        <span className="logo-orbit" />
        <span className="logo-star">✦</span>
      </div>
      <div>
        <h1>KULORA</h1>
        <p>Legacy that shines.</p>
      </div>
    </div>
  );
}

function App() {
  const [isSignup, setIsSignup] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");

  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  // Restore existing login session after page refresh
  useEffect(() => {
    let isMounted = true;

    async function checkSession() {
      try {
        const currentUser = await getCurrentUser();

        if (isMounted && currentUser) {
          setUser(currentUser);
        }
      } catch (error) {
        console.error("Session check failed:", error);
      } finally {
        if (isMounted) {
          setCheckingSession(false);
        }
      }
    }

    checkSession();

    return () => {
      isMounted = false;
    };
  }, []);

  // Login / Signup
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!loginId.trim() || !password.trim()) {
      setMessage("Please enter your Login ID and Password.");
      return;
    }

    if (isSignup && !fullName.trim()) {
      setMessage("Please enter your full name.");
      return;
    }

    if (isSignup && loginId.trim().length < 4) {
      setMessage("Login ID must contain at least 4 characters.");
      return;
    }

    if (password.length < 6) {
      setMessage("Password must contain at least 6 characters.");
      return;
    }

    setIsSubmitting(true);

    try {
      let response;

      if (isSignup) {
        response = await registerStudent({
          fullName: fullName.trim(),
          loginId: loginId.trim(),
          password
        });
      } else {
        response = await loginStudent({
          loginId: loginId.trim(),
          password
        });
      }

      setUser(response);
      setPassword("");
      setMessage("");

    } catch (error) {
      setMessage(error.message || "Unable to connect to server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Logout
  const handleLogout = async () => {
    try {
      await logoutStudent();
      setUser(null);
      setLoginId("");
      setPassword("");
      setFullName("");
      setMessage("");
      setIsSignup(false);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  // Show loading while checking saved session
  if (checkingSession) {
    return (
      <div className="auth-page">
        <div className="welcome-pill">
          <Sparkles size={19} />
          Loading KULORA...
        </div>
      </div>
    );
  }

  // Open Dashboard after successful login/signup
  if (user) {
    return (
      <Dashboard
        loginId={user.loginId}
        fullName={user.fullName}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <main className="auth-page">
      <div className="background-grid" />
      <div className="neon-ring ring-one" />
      <div className="neon-ring ring-two" />
      <div className="neon-arc arc-one" />
      <div className="neon-arc arc-two" />

      <div className="star-field">
        <span>✦</span>
        <span>✧</span>
        <span>✦</span>
        <span>·</span>
      </div>

      <div className="welcome-pill">
        <Sparkles size={19} />
        Welcome to KULORA
      </div>

      <div className="auth-layout">
        <section className="brand-section">
          <BrandLogo />

          <div className="brand-content">
            <h2>
              Plan Smart.
              <br />
              Achieve <span>More.</span>
            </h2>

            <p className="brand-description">
              Your MIT-WPU Target CGPA Predictor
            </p>

            <div className="benefits-list">
              <div className="benefit">
                <div className="benefit-icon">
                  <Target size={25} />
                </div>
                <span>Calculate your target CGPA</span>
              </div>

              <div className="benefit">
                <div className="benefit-icon">
                  <ChartNoAxesColumnIncreasing size={25} />
                </div>
                <span>Know required marks</span>
              </div>

              <div className="benefit">
                <div className="benefit-icon trophy-icon">
                  <Trophy size={25} />
                </div>
                <span>Achieve your academic goals</span>
              </div>
            </div>
          </div>

          <CampusIllustration />

          <div className="brand-footer">
            © 2026 KULORA. All rights reserved.
          </div>
        </section>

        <section className="form-section">
          <div className="login-card">
            <div className="card-decoration" />

            <div className="form-header">
              <div className="form-logo">
                <GraduationCap size={65} />
              </div>

              <h2>{isSignup ? "Create Account" : "Welcome Back!"}</h2>

              <p>
                {isSignup
                  ? "Join KULORA and plan your academic goals."
                  : "Sign in to calculate your academic goals."}
              </p>
            </div>

            <form onSubmit={handleSubmit}>
              {isSignup && (
                <div className="input-group">
                  <UserRound size={23} />
                  <input
                    type="text"
                    placeholder="Enter your Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
              )}

              <div className="input-group">
                <UserRound size={23} />
                <input
                  type="text"
                  placeholder="Enter your Login ID"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  autoComplete="username"
                />
              </div>

              <div className="input-group">
                <LockKeyhole size={23} />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    isSignup ? "new-password" : "current-password"
                  }
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff size={23} />
                  ) : (
                    <Eye size={23} />
                  )}
                </button>
              </div>

              {message && (
                <div className="form-message">
                  {message}
                </div>
              )}

              <button
                type="submit"
                className="login-button"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? "Please wait..."
                  : isSignup
                    ? "Create Account"
                    : "Login"}

                {!isSubmitting && <ArrowRight size={22} />}
              </button>
            </form>

            <div className="divider">
              <span />
              <p>or</p>
              <span />
            </div>

            <button
              type="button"
              className="google-button"
              onClick={() =>
                setMessage(
                  "Google authentication will be connected later."
                )
              }
            >
              <span className="google-g">G</span>
              Continue with Google
            </button>

            <div className="signup-text">
              {isSignup
                ? "Already have an account?"
                : "Don't have an account?"}

              <button
                type="button"
                onClick={() => {
                  setIsSignup(!isSignup);
                  setMessage("");
                  setShowPassword(false);
                }}
              >
                {isSignup ? "Login" : "Sign Up"}
                <ArrowRight size={17} />
              </button>
            </div>

            <p className="security-note">
              Secure academic planning with KULORA
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

export default App;