const Trainer = require("../models/trainerSchema");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Program = require("../models/programSchema");

const DEFAULT_TRAINER_ID = Number(process.env.DEFAULT_TRAINER_ID) || 1001;

const getNextTrainerId = async () => {
  const latest = await Trainer.findOne().sort({ trainerId: -1 }).select("trainerId");
  if (latest?.trainerId) {
    return latest.trainerId + 1;
  }
  return DEFAULT_TRAINER_ID;
};

const trainerSignup = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      age,
      gender,
      address,
      specialization = [],
      skills = [],
    } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "Name, email, and password are required" });
    }

    const normalizedEmail = email.toLowerCase();

    const existingTrainer = await Trainer.findOne({ email: normalizedEmail });
    if (existingTrainer) {
      return res.status(409).json({ success: false, message: "A trainer with this email already exists" });
    }

    if (phone) {
      const phoneExists = await Trainer.findOne({ phone });
      if (phoneExists) {
        return res.status(409).json({ success: false, message: "A trainer with this phone already exists" });
      }
    }

    const trainerId = await getNextTrainerId();
    const hashedPassword = await bcrypt.hash(password, 10);

    const trainer = await Trainer.create({
      trainerId,
      name,
      email: normalizedEmail,
      password: hashedPassword,
      phone,
      age,
      gender,
      address,
      specialization: Array.isArray(specialization) ? specialization : [specialization].filter(Boolean),
      skills: Array.isArray(skills) ? skills : [skills].filter(Boolean),
    });

    const token = jwt.sign(
      { trainerId: trainer._id, email: trainer.email },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "2h" }
    );

    return res.status(201).json({
      success: true,
      message: "Trainer account created successfully",
      token,
      trainer: {
        id: trainer._id,
        trainerId: trainer.trainerId,
        name: trainer.name,
        email: trainer.email,
      },
    });
  } catch (error) {
    console.error("trainerSignup error:", error);
    return res.status(500).json({ success: false, message: "Unable to create trainer account" });
  }
};

const DEFAULT_TRAINER_EMAIL = process.env.DEFAULT_TRAINER_EMAIL || "trainer@trackwise.ai";
const DEFAULT_TRAINER_PASSWORD = process.env.DEFAULT_TRAINER_PASSWORD || "Trainer@123";

const ensureDefaultTrainer = async () => {
  let trainer = await Trainer.findOne({ email: DEFAULT_TRAINER_EMAIL });

  if (!trainer) {
    const hashedPassword = await bcrypt.hash(DEFAULT_TRAINER_PASSWORD, 10);

    trainer = new Trainer({
      trainerId: await getNextTrainerId(),
      name: "Default Trainer",
      email: DEFAULT_TRAINER_EMAIL,
      password: hashedPassword,
      age: 30,
      gender: "Other",
      address: "123 Default Street",
      phone: "9999999999",
      specialization: ["General Mentorship"],
      skills: ["Coaching"],
    });

    await trainer.save();
  }

  return trainer;
};


const getTrainer = async (req, res) => {
  try {

    const trainer = await Trainer.findById(req.query.trainerId);

    if (!trainer) {
      return res.status(404).json({ message: "Trainer not found" });
    }
    res.status(200).json({
      trainer: trainer,
      success: true
    });
  }
  catch (err) {
    res.status(500).json({ message: "Error fetching trainer" });
  }
}

const trainerLogin = async (req, res) => {

  try {
    await ensureDefaultTrainer();

    const { email, password } = req.body.formData;


    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }


    const trainer = await Trainer.findOne({ email });
    if (!trainer) {
      return res.status(404).json({ message: "Trainer not found" });
    }


    const isPasswordValid = await bcrypt.compare(password, trainer.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }


    const token = jwt.sign(
      { trainerId: trainer._id, email: trainer.email },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "1h" }
    );


    res.status(200).json({
      message: "Login successful",
      success: true,
      token,
      trainer: {
        email: trainer.email,
        name: trainer.name,
        trainerId: trainer.trainerId,
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error", success: false });
  }
};

const getTrainerData = async (req, res) => {
  try {
    const trainerId = req.query.trainerId;
    const trainer = await Trainer.findById(trainerId).select('-password').populate("programsAssigned");
    if (!trainer) {
      return res.status(404).json({ success: false, message: "Trainer not found" });
    }
    return res.status(200).json({
      message: "Trainer data retrieved successfully",
      success: true,
      trainer,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error", success: false });
  }
};

const markTaskCompleted = async (req, res) => {
  const { programId, trainerId, taskId } = req.body;


  try {

    const program = await Program.findById(programId);

    if (!program) {
      return res.status(404).json({ success: false, message: "Program not found" });
    }


    if (program.trainerAssigned.toString() !== trainerId) {
      return res.status(403).json({ success: false, message: "Trainer not assigned to this program" });
    }


    const taskIndex = program.dailyTasks.findIndex(task => task._id.toString() === taskId);


    if (taskIndex === -1) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }


    program.dailyTasks[taskIndex].completed = true;




    await program.save();


    return res.status(200).json({ success: true, message: "Task marked as completed", program });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const markAttendance = async (req, res) => {
  const { trainerId, attendanceData } = req.body;

  console.log(attendanceData);

  if (!trainerId || !attendanceData || !attendanceData.date || !attendanceData.status) {
    return res
      .status(400)
      .json({ error: 'Trainer ID and complete attendance data (date, status) are required.' });
  }

  try {
    const trainer = await Trainer.findById(trainerId);
    if (!trainer) {
      return res.status(404).json({ success: false, error: 'Trainer not found.' });
    }

    const existingAttendanceIndex = trainer.attendance.findIndex(
      (entry) => new Date(entry.date).toDateString() === new Date(attendanceData.date).toDateString()
    );

    
    if (existingAttendanceIndex !== -1) {
      trainer.attendance[existingAttendanceIndex].status = attendanceData.status; 
      await trainer.save();
      return res.status(200).json({
        success: true,
        message: 'Attendance updated successfully.',
        trainer,
      });
    }

    
    const attendanceDate = new Date(attendanceData.date);

    const nineAM = new Date(attendanceDate);
    nineAM.setHours(9, 0, 0, 0);
    const tenAM = new Date(attendanceDate);
    tenAM.setHours(10, 0, 0, 0);

    if (!attendanceData.status) {
      
      if (attendanceDate < nineAM) {
        attendanceData.status = 'Present';
      } else if (attendanceDate >= nineAM && attendanceDate < tenAM) {
        attendanceData.status = 'Late';
      } else {
        attendanceData.status = 'Absent';
      }
    }

    
    trainer.attendance.push({
      date: attendanceDate,
      status: attendanceData.status,
    });

    await trainer.save();

    return res
      .status(200)
      .json({ success: true, message: 'Attendance marked successfully.', trainer });
  } catch (error) {
    console.error('Error marking attendance:', error);
    return res
      .status(500)
      .json({ success: false, error: 'An error occurred while marking attendance.' });
  }
};



const resetPassword = async (req, res) => {
  try {
    const { email, trainerId, newPassword, oldPassword } = req.body;

    if (!email || !trainerId || !newPassword || !oldPassword) {
      return res.status(400).json({ success: false, message: "Please provide all required fields" });
    }


    const trainer = await Trainer.findOne({ email });
    if (!trainer) {
      return res.status(404).json({ success: false, message: "Trainer not found" });
    }


    const isMatch = await bcrypt.compare(oldPassword, trainer.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Old password is incorrect" });
    }


    const hashedPassword = await bcrypt.hash(newPassword, 10);


    trainer.password = hashedPassword;
    await trainer.save();

    return res.status(200).json({ success: true, message: "Password reset successfully" });
  } catch (error) {
    console.error("Error resetting password:", error);
    return res.status(500).json({ success: false, message: "Server error. Please try again later." });
  }
};




module.exports = {
  trainerSignup,
  markAttendance,
  trainerLogin,
  getTrainer,
  getTrainerData,
  markTaskCompleted,
  resetPassword,
};
