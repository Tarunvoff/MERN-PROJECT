import "./authpage.css";
import { useState } from "react";
import TrainerIllustration from "../../assets/illustrations/employee-works-on-deadlines.svg";
import AdminIllustration from "../../assets/illustrations/businessman-is-doing-market-research.svg";
import StudentIllustration from "../../assets/illustrations/student-learning.svg";
import TrainerAuthCard from "../../components/TrainerAuthCard/TrainerAuthCard";
import AdminAuthCard from "../../components/AdminAuthCard/AdminAuthCard";
import StudentAuthCard from "../../components/StudentAuthCard/StudentAuthCard";
import { Shield, Users, GraduationCap } from "lucide-react";

export default function AuthPage() {
    const [activeRole, setActiveRole] = useState("admin");

    return (
        <div className="authpage-container">
            <div className="authpage-container-grid" />
            <div className="role-switch-container">
                <div
                    className={`admin-switch-button ${activeRole === "admin" ? "active" : ""}`}
                    onClick={() => setActiveRole("admin")}
                >
                    <Shield style={{
                        marginRight: "0.3rem"
                    }} size={"1.3rem"} />
                    Admin
                </div>
                <div
                    className={`trainer-switch-button ${activeRole === "trainer" ? "active" : ""}`}
                    onClick={() => setActiveRole("trainer")}
                >
                    <Users style={{
                        marginRight: "0.3rem"
                    }} size={"1.3rem"} />
                    Trainer
                </div>
                <div
                    className={`student-switch-button ${activeRole === "student" ? "active" : ""}`}
                    onClick={() => setActiveRole("student")}
                >
                    <GraduationCap style={{
                        marginRight: "0.3rem"
                    }} size={"1.3rem"} />
                    Student
                </div>
            </div>
            <div className="authpage-content">
                <div
                    className={`authpage-left ${activeRole === "trainer" ? "trainer-bg" : activeRole === "student" ? "student-bg" : "admin-bg"}`}
                >
                    <div className={activeRole === "trainer" ? "authpage-left-trainer-top" : activeRole === "admin" ? "authpage-left-admin-top" : "authpage-left-student-top"}>
                        <img
                            loading="lazy"
                            src={activeRole === "trainer" ? TrainerIllustration : activeRole === "admin" ? AdminIllustration : StudentIllustration}
                            className={activeRole === "trainer" ? "trainer-illus-active" : activeRole === "admin" ? "admin-illus-active" : "student-illus-active"}
                            alt={activeRole === "trainer" ? "Trainer Illustration" : activeRole === "admin" ? "Admin Illustration" : "Student Illustration"}
                        />
                    </div>
                    <div className="authpage-left-bottom">
                        <div className="authpage-left-title">
                            {activeRole === "trainer" ? "Shape Futures" : activeRole === "student" ? "Keep Learning" : "Lead the Way"}
                        </div>
                        <div className="authpage-left-subtitle">
                            {activeRole === "trainer"
                                ? "Inspire and guide learners toward excellence."
                                : activeRole === "student"
                                    ? "Review assignments, track progress, and chat with AI tutor."
                                    : "Strategize, manage, and drive impactful results."}
                        </div>
                    </div>
                </div>
                <div className="authpage-right">
                    {activeRole === "trainer" ? <TrainerAuthCard /> : activeRole === "student" ? <StudentAuthCard /> : <AdminAuthCard />}
                </div>
            </div>
        </div>
    );
}
