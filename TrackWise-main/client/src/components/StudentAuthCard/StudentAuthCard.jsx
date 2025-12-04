import { useState } from "react";
import { useDispatch } from "react-redux";
import { Mail, Lock, GraduationCap, Loader2, User, BookOpen, ArrowRight, UserPlus } from "lucide-react";
import { showToast } from "../../hooks/useToast";
import { studentLogin, studentSignup, getStudentProfile } from "../../services/StudentOperations";
import { setAuthState } from "../../redux/actions/authActions";
import { setStudentLoading } from "../../redux/actions/studentActions";

const defaultSignup = {
  name: "",
  email: "",
  password: "",
  enrolledPrograms: "",
};

export default function StudentAuthCard() {
  const dispatch = useDispatch();
  const [activeTab, setActiveTab] = useState("signin");
  const [signinData, setSigninData] = useState({ email: "", password: "" });
  const [signupData, setSignupData] = useState(defaultSignup);
  const [loading, setLoading] = useState(false);

  const handleSigninChange = (event) => {
    const { name, value } = event.target;
    setSigninData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSignupChange = (event) => {
    const { name, value } = event.target;
    setSignupData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const finishAuth = async (token, student, successMessage) => {
    localStorage.setItem("Token", token);
    dispatch(setAuthState(true, "student", student?.id || student?._id || student?.studentId));
    await getStudentProfile(token, dispatch);
    showToast(successMessage, "success");
    window.location.href = "/student";
  };

  const handleSignin = async (event) => {
    event.preventDefault();

    if (!signinData.email || !signinData.password) {
      showToast("Email and password are required", "error");
      return;
    }

    try {
      setLoading(true);
      dispatch(setStudentLoading(true));
      const response = await studentLogin(signinData);

      if (!response?.success) {
        throw new Error(response?.message || "Unable to login");
      }

      await finishAuth(response.token, response.student, "Login successful");
    } catch (error) {
      const message = error?.message || error?.response?.data?.message || "Unable to login";
      showToast(message, "error");
    } finally {
      dispatch(setStudentLoading(false));
      setLoading(false);
    }
  };

  const handleSignup = async (event) => {
    event.preventDefault();

    if (!signupData.name || !signupData.email || !signupData.password) {
      showToast("Name, email, and password are required", "error");
      return;
    }

    try {
      setLoading(true);
      dispatch(setStudentLoading(true));

      const payload = {
        name: signupData.name,
        email: signupData.email,
        password: signupData.password,
        enrolledPrograms: signupData.enrolledPrograms
          ? signupData.enrolledPrograms.split(",").map((item) => item.trim()).filter(Boolean)
          : [],
      };

      const response = await studentSignup(payload);

      if (!response?.success) {
        throw new Error(response?.message || "Unable to create student");
      }

      await finishAuth(response.token, response.student, "Student account created");
    } catch (error) {
      const message = error?.response?.data?.message || error?.message || "Unable to create student";
      showToast(message, "error");
    } finally {
      dispatch(setStudentLoading(false));
      setLoading(false);
    }
  };

  return (
    <div className="authpage-right-trainer-container">
      <div className="authpage-right-trainer-header right-header-visible">
        <div className="authpage-right-title">Student Portal</div>
        <div className="authpage-right-subtitle">
          {activeTab === "signin"
            ? "Access your personalised learning dashboard and AI tutor."
            : "Create your student account to start learning."}
        </div>
      </div>

      <div className="auth-card-tabs">
        <button
          type="button"
          className={`auth-tab-button ${activeTab === "signin" ? "active" : ""}`}
          onClick={() => setActiveTab("signin")}
        >
          <ArrowRight size={16} /> Sign In
        </button>
        <button
          type="button"
          className={`auth-tab-button ${activeTab === "signup" ? "active" : ""}`}
          onClick={() => setActiveTab("signup")}
        >
          <UserPlus size={16} /> Sign Up
        </button>
      </div>

      <div className="authpage-right-trainer-content">
        {activeTab === "signin" ? (
          <form className="authpage-right-trainer-form" onSubmit={handleSignin}>
            <div className="authpage-right-trainer-email-wrapper">
              <label className="authpage-right-trainer-email-label">
                <Mail size={"1.2rem"} color="#374151" style={{ marginRight: "8px" }} /> Email
              </label>
              <input
                className="authpage-right-trainer-email-input"
                type="email"
                name="email"
                value={signinData.email}
                onChange={handleSigninChange}
                placeholder="student@trackwise.ai"
                required
              />
            </div>
            <div className="authpage-right-trainer-password-wrapper">
              <label className="authpage-right-trainer-password-label">
                <Lock size={"1.2rem"} color="#374151" style={{ marginRight: "8px" }} /> Password
              </label>
              <input
                className="authpage-right-trainer-password-input"
                type="password"
                name="password"
                value={signinData.password}
                onChange={handleSigninChange}
                placeholder="Password"
                required
              />
            </div>
            <button
              type="submit"
              className="authpage-right-trainer-login-button"
              style={{ marginTop: "1rem", width: "100%", borderRadius: "10px" }}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="spin" size={18} /> Logging in...
                </>
              ) : (
                <>
                  <GraduationCap size={18} style={{ marginRight: "0.35rem" }} /> Sign In
                </>
              )}
            </button>
          </form>
        ) : (
          <form className="authpage-right-trainer-form" onSubmit={handleSignup}>
            <div className="auth-form-grid">
              <label className="auth-form-field">
                <span><User size={16} /> Full Name</span>
                <input name="name" value={signupData.name} onChange={handleSignupChange} required />
              </label>
              <label className="auth-form-field">
                <span><Mail size={16} /> Email</span>
                <input type="email" name="email" value={signupData.email} onChange={handleSignupChange} required />
              </label>
              <label className="auth-form-field">
                <span><Lock size={16} /> Password</span>
                <input type="password" name="password" value={signupData.password} onChange={handleSignupChange} required />
              </label>
              <label className="auth-form-field address">
                <span><BookOpen size={16} /> Enrolled Programs</span>
                <input
                  name="enrolledPrograms"
                  value={signupData.enrolledPrograms}
                  onChange={handleSignupChange}
                  placeholder="Program IDs (optional, comma separated)"
                />
              </label>
            </div>
            <button
              type="submit"
              className="authpage-right-trainer-login-button"
              style={{ marginTop: "1rem", width: "100%", borderRadius: "10px" }}
              disabled={loading}
            >
              {loading ? "Creating account..." : "Create Student Account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
