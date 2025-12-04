import { Lock, Mail, Phone, User, Briefcase, ListChecks, ArrowRight, UserPlus } from "lucide-react";
import { useState } from "react";
import { handleTrainerLogin, trainerSignup } from "../../services/TrainerOperations";
import { showToast } from "../../hooks/useToast";

const defaultSignup = {
    name: "",
    email: "",
    password: "",
    phone: "",
    age: "",
    gender: "Other",
    address: "",
    specialization: "",
    skills: "",
};

export default function TrainerAuthCard() {
    const [activeTab, setActiveTab] = useState("signin");
    const [signinData, setSigninData] = useState({ email: "", password: "" });
    const [signupData, setSignupData] = useState(defaultSignup);
    const [loading, setLoading] = useState(false);

    const handleSigninChange = (event) => {
        const { name, value } = event.target;
        setSigninData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSignupChange = (event) => {
        const { name, value } = event.target;
        setSignupData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSignin = async (event) => {
        event.preventDefault();
        if (!signinData.email || !signinData.password) {
            showToast("Email and password are required", "error");
            return;
        }

        try {
            setLoading(true);
            const response = await handleTrainerLogin(signinData);

            if (response?.success) {
                showToast("Login successful", "success");
                localStorage.setItem("Token", response.token);
                window.location.href = "/trainer";
            } else {
                showToast(response?.message || "Invalid credentials", "error");
            }
        } catch (error) {
            const message = error?.message || error?.response?.data?.message || "Unable to login";
            showToast(message, "error");
        } finally {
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
            const payload = {
                ...signupData,
                age: signupData.age ? Number(signupData.age) : undefined,
                specialization: signupData.specialization
                    ? signupData.specialization.split(",").map((item) => item.trim()).filter(Boolean)
                    : [],
                skills: signupData.skills
                    ? signupData.skills.split(",").map((item) => item.trim()).filter(Boolean)
                    : [],
            };

            const response = await trainerSignup(payload);

            if (response?.success) {
                showToast("Trainer account created. You can now sign in!", "success");
                localStorage.setItem("Token", response.token);
                window.location.href = "/trainer";
            } else {
                showToast(response?.message || "Unable to create trainer", "error");
            }
        } catch (error) {
            const message = error?.response?.data?.message || error?.message || "Unable to create trainer";
            showToast(message, "error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="authpage-right-trainer-container">
            <div className="authpage-right-trainer-header right-header-visible">
                <div className="authpage-right-title">Trainer Portal</div>
                <div className="authpage-right-subtitle">
                    {activeTab === "signin"
                        ? "Already onboarded? Sign in to manage your cohorts."
                        : "New to TrackWise? Create your trainer profile and start mentoring."}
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
                                placeholder="trainer@trackwise.ai"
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
                            {loading ? "Signing in..." : "Sign In"}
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
                            <label className="auth-form-field">
                                <span><Phone size={16} /> Phone</span>
                                <input name="phone" value={signupData.phone} onChange={handleSignupChange} placeholder="Optional" />
                            </label>
                            <label className="auth-form-field">
                                <span>Age</span>
                                <input type="number" name="age" value={signupData.age} onChange={handleSignupChange} min="18" placeholder="Optional" />
                            </label>
                            <label className="auth-form-field">
                                <span>Gender</span>
                                <select name="gender" value={signupData.gender} onChange={handleSignupChange}>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                            </label>
                            <label className="auth-form-field address">
                                <span>Address</span>
                                <input name="address" value={signupData.address} onChange={handleSignupChange} placeholder="Optional" />
                            </label>
                            <label className="auth-form-field">
                                <span><Briefcase size={16} /> Specializations</span>
                                <input
                                    name="specialization"
                                    value={signupData.specialization}
                                    onChange={handleSignupChange}
                                    placeholder="e.g. React, JavaScript"
                                />
                            </label>
                            <label className="auth-form-field">
                                <span><ListChecks size={16} /> Skills</span>
                                <input
                                    name="skills"
                                    value={signupData.skills}
                                    onChange={handleSignupChange}
                                    placeholder="Comma separated"
                                />
                            </label>
                        </div>
                        <button
                            type="submit"
                            className="authpage-right-trainer-login-button"
                            style={{ marginTop: "1rem", width: "100%", borderRadius: "10px" }}
                            disabled={loading}
                        >
                            {loading ? "Creating account..." : "Create Trainer Account"}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
