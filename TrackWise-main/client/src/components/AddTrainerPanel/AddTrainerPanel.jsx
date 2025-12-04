/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { X, UserPen, CheckCircle, User, Mail, Award, Phone, Calendar, MapPin, Plus, Trash, Lock, Copy } from 'lucide-react';
import { handleAddTrainer } from '../../services/AdminOperations';
import { showToast } from '../../hooks/useToast';

export default function AddTrainerPanel({ isOpen, onRequestClose, onAddTrainerSuccess }) {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        age: '',
        gender: '',
        specialization: '',
        address: '',
        skills: [],
        password: ''
    });
    const token = localStorage.getItem("Token")

    const [errors, setErrors] = useState({});
    const [skillInput, setSkillInput] = useState('');
    const [createdCredentials, setCreatedCredentials] = useState(null);
    const [copyStatus, setCopyStatus] = useState('');
    const panelRef = useRef(null);

    const validateForm = () => {
        const newErrors = {};

        if (!formData.name.trim()) newErrors.name = 'Name is required.';

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!formData.email.trim()) {
            newErrors.email = 'Email is required.';
        } else if (!emailRegex.test(formData.email)) {
            newErrors.email = 'Invalid email format.';
        }

        const phoneRegex = /^[0-9]{10}$/;
        if (!formData.phone.trim()) {
            newErrors.phone = 'Phone number is required.';
        } else if (!phoneRegex.test(formData.phone)) {
            newErrors.phone = 'Invalid phone number.';
        }

        if (!formData.age.trim()) newErrors.age = 'Age is required.';
        if (!formData.gender.trim()) newErrors.gender = 'Gender is required.';
        if (!formData.specialization.trim()) newErrors.specialization = 'Specialization is required.';
        if (!formData.address.trim()) newErrors.address = 'Address is required.';

        if (!formData.password.trim()) {
            newErrors.password = 'Temporary password is required.';
        } else if (formData.password.length < 8) {
            newErrors.password = 'Password must be at least 8 characters.';
        }


        if (formData.skills.length === 0) {
            newErrors.skills = 'At least one skill is required.';
        }

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };


    const handleSkillInputChange = (e) => setSkillInput(e.target.value);

    const addSkill = () => {
        if (skillInput.trim() && !formData.skills.includes(skillInput.trim())) {
            setFormData((prev) => ({
                ...prev,
                skills: Array.isArray(prev.skills) ? [...prev.skills, skillInput.trim()] : [skillInput.trim()],
            }));
            setSkillInput('');
        }
    };

    useEffect(() => {
        if (createdCredentials && panelRef.current) {
            panelRef.current.scrollTop = 0;
        }
    }, [createdCredentials]);

    const removeSkill = (index) => {
        setFormData((prev) => ({
            ...prev,
            skills: prev.skills.filter((_, i) => i !== index),
        }));
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => ({ ...prev, [name]: '' }));
    };

    const handleSave = async (e) => {
        e.preventDefault();

        if (!validateForm()) return;

        console.log('Saving Trainer Data:', formData);

        try {
            const response = await handleAddTrainer(token,formData);

            if (response.success) {
                onAddTrainerSuccess()
                console.log('Trainer added:', response);
                showToast("Trainer added. Share the temporary password below.", "success");
                setCreatedCredentials({
                    name: response.trainer?.name,
                    email: response.trainer?.email,
                    tempPassword: response.tempPassword,
                });
                setCopyStatus('');


                setFormData({
                    name: '',
                    email: '',
                    phone: '',
                    age: '',
                    gender: '',
                    specialization: '',
                    address: '',
                    skills: [],
                    password: ''
                });
                setSkillInput('');
                setErrors({});
            }
            else {
                console.log('Error adding trainer:', response);
                showToast("Error adding trainer.", "error");
            }

        } catch (error) {
            console.error('Error while saving trainer:', error);
        }
    };

    const handleClose = () => {
        console.log('Panel closed');
        setCreatedCredentials(null);
        setCopyStatus('');
        onRequestClose();
    };

    const handleCopyPassword = async () => {
        if (!createdCredentials?.tempPassword) return;
        try {
            await navigator.clipboard.writeText(createdCredentials.tempPassword);
            setCopyStatus('Copied!');
        } catch (error) {
            console.error('copy temp password failed:', error);
            setCopyStatus('Copy failed. Copy manually.');
        }
    };

    return (
        <div ref={panelRef} className={`add-trainer-panel ${isOpen ? 'add-trainer-panel--open' : 'add-trainer-panel--close'}`}>
            <div className="add-trainer-panel__header">
                <h2 className="add-trainer-panel__title">Add Trainer</h2>
                <button className="add-trainer-panel__close-icon" onClick={handleClose}>
                    <X color="#333" size={24} />
                </button>
            </div>
            {createdCredentials && (
                <div className="add-trainer-panel__credentials" role="status">
                    <div className="add-trainer-panel__credentials-header">
                        <CheckCircle size={20} />
                        <div>
                            <strong>{createdCredentials.name || 'Trainer'} added</strong>
                            <p>Share these temporary credentials securely and remind them to reset their password after first login.</p>
                        </div>
                    </div>
                    <dl>
                        <div className="add-trainer-panel__credential-row">
                            <dt>Email</dt>
                            <dd>{createdCredentials.email}</dd>
                        </div>
                        <div className="add-trainer-panel__credential-row">
                            <dt>Temporary password</dt>
                            <dd>{createdCredentials.tempPassword}</dd>
                        </div>
                    </dl>
                    <div className="add-trainer-panel__credential-actions">
                        <button type="button" onClick={handleCopyPassword}>
                            <Copy size={16} /> Copy password
                        </button>
                        {copyStatus && <span className="add-trainer-panel__copy-status">{copyStatus}</span>}
                    </div>
                    <small className="add-trainer-panel__credential-note">
                        Trainers can reset their password from the dashboard via the existing “Reset Password” option.
                    </small>
                </div>
            )}
            <form className="add-trainer-panel__form">
                <div className="add-trainer-panel__form-group">
                    <label>
                        <User style={{ marginRight: '8px' }} />
                        Name
                    </label>
                    <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="Enter trainer's name"
                        required
                    />
                    {errors.name && <span className="error-text">{errors.name}</span>}
                </div>
                <div className="add-trainer-panel__form-group">
                    <label>
                        <Mail style={{ marginRight: '8px' }} />
                        Email
                    </label>
                    <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="Enter trainer's email"
                        required
                    />
                    {errors.email && <span className="error-text">{errors.email}</span>}
                </div>
                <div className="add-trainer-panel__form-group">
                    <label>
                        <Lock style={{ marginRight: '8px' }} />
                        Temporary Password
                    </label>
                    <input
                        type="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        placeholder="Enter at least 8 characters"
                        required
                    />
                    {errors.password && <span className="error-text">{errors.password}</span>}
                </div>
                <div className="add-trainer-panel__form-group">
                    <label>
                        <Phone style={{ marginRight: '8px' }} />
                        Phone
                    </label>
                    <input
                        type="text"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="Enter phone number"
                        required
                    />
                    {errors.phone && <span className="error-text">{errors.phone}</span>}
                </div>
                <div className="add-trainer-panel__form-group">
                    <label>
                        <Calendar style={{ marginRight: '8px' }} />
                        Age
                    </label>
                    <input
                        type="number"
                        name="age"
                        value={formData.age}
                        onChange={handleChange}
                        placeholder="Enter age"
                        required
                    />
                    {errors.age && <span className="error-text">{errors.age}</span>}
                </div>
                <div className="add-trainer-panel__form-group">
                    <label>
                        <UserPen style={{ marginRight: '8px' }} />
                        Gender
                    </label>
                    <select name="gender" value={formData.gender} onChange={handleChange} required>
                        <option value="" disabled>Select gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                    </select>
                    {errors.gender && <span className="error-text">{errors.gender}</span>}
                </div>
                <div className="add-trainer-panel__form-group">
                    <label>
                        <MapPin style={{ marginRight: '8px' }} />
                        Address
                    </label>
                    <textarea
                        name="address"
                        value={formData.address}
                        onChange={handleChange}
                        placeholder="Enter address"
                        rows="3"
                        required
                    />
                    {errors.address && <span className="error-text">{errors.address}</span>}
                </div>
                <div className="add-trainer-panel__form-group">
                    <label>
                        <Award style={{ marginRight: '8px' }} />
                        Specialization
                    </label>
                    <select
                        name="specialization"
                        value={formData.specialization}
                        onChange={handleChange}
                        required
                    >
                        <option value="" disabled>Select specialization</option>
                        {[
                            'Web Development',
                            'Blockchain',
                            'Artificial Intelligence',
                            'Data Science',
                            'Cybersecurity',
                            'Cloud Computing',
                            'Internet of Things (IoT)',
                            'Machine Learning',
                            'DevOps'
                        ].map((specialization, index) => (
                            <option key={index} value={specialization}>
                                {specialization}
                            </option>
                        ))}
                    </select>
                    {errors.specialization && <span className="error-text">{errors.specialization}</span>}
                </div>

                <div className="add-trainer-panel__form-group">
                    <label>
                        <Award style={{ marginRight: '8px' }} />
                        Skills
                    </label>
                    <div className="add-trainer-panel__skills-input">
                        <input
                            type="text"
                            value={skillInput}
                            onChange={handleSkillInputChange}
                            placeholder="Enter a skill"
                        />
                        <button type="button" onClick={addSkill}>
                            <Plus size={"1.2rem"} />
                        </button>
                    </div>
                    {errors.skills && <span className="error-text">{errors.skills}</span>}
                    <div className="add-trainer-panel__skills-list">
                        {Array.isArray(formData.skills) &&
                            formData.skills.map((skill, index) => (
                                <div key={index} className="skill-item">
                                    <span>{skill}</span>
                                    <button
                                        style={{ marginLeft: "1.5rem",background:"transparent" }}
                                        className="skills-trash-button"
                                        type="button"
                                        onClick={() => removeSkill(index)}
                                    >
                                        <Trash color='#e74c3c' size={"1rem"} />
                                    </button>
                                </div>
                            ))}
                    </div>
                </div>
                <div className="add-trainer-panel__actions">
                    <button
                        type="button"
                        className="add-trainer-panel__save-button"
                        onClick={handleSave}
                    >
                        <CheckCircle size={"1rem"} style={{ marginRight: '5px' }} />
                        Save
                    </button>
                </div>
            </form>
        </div>
    );
}
