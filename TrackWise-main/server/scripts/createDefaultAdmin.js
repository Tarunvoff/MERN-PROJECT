const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Admin = require('../models/adminSchema');
const Counter = require('../models/counterSchema');
require('dotenv').config();

const createDefaultAdmin = async () => {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.DB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('Connected to MongoDB');

        // Default credentials
        const defaultEmail = 'admin@trackwise.com';
        const defaultPassword = 'Admin@123456';
        const defaultName = 'Default Admin';
        const defaultPhone = '1234567890';

        // Check if admin already exists
        const existingAdmin = await Admin.findOne({ email: defaultEmail });
        if (existingAdmin) {
            console.log(`Admin with email ${defaultEmail} already exists.`);
            console.log(`Email: ${existingAdmin.email}`);
            console.log(`Admin ID: ${existingAdmin.adminId}`);
            await mongoose.disconnect();
            return;
        }

        // Get next admin ID
        const counter = await Counter.findOneAndUpdate(
            { _id: 'adminId' },
            { $inc: { sequence_value: 1 } },
            { new: true, upsert: true }
        );

        const adminId = counter.sequence_value;

        // Hash password
        const hashedPassword = await bcrypt.hash(defaultPassword, 10);

        // Create new admin
        const newAdmin = new Admin({
            adminId,
            name: defaultName,
            email: defaultEmail,
            phone: defaultPhone,
            password: hashedPassword
        });

        await newAdmin.save();

        console.log('✅ Default admin created successfully!');
        console.log('\n--- Default Admin Credentials ---');
        console.log(`Email: ${defaultEmail}`);
        console.log(`Password: ${defaultPassword}`);
        console.log(`Admin ID: ${adminId}`);
        console.log('-----------------------------------\n');
        console.log('⚠️  Please change this password after first login!');

        await mongoose.disconnect();
    } catch (error) {
        console.error('Error creating default admin:', error.message);
        process.exit(1);
    }
};

createDefaultAdmin();
