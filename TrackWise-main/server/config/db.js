// config/db.js
const mongoose = require('mongoose');

const connectToDB = async () => {
  try {
    const dbURI = process.env.DB_URI;
    if (!dbURI) throw new Error('DB_URI is not defined in environment variables.');

    // Mask credentials (if any) when printing
    const preview = dbURI.replace(/(mongodb\+srv?:\/\/)(.*@)?(.*)/, (m, p1, p2, p3) => `${p1}${p2 ? '***@' : ''}${p3}`);
    console.log('Connecting to DB:', preview);

    await mongoose.connect(dbURI); // modern driver ignores old options
    console.log('Successfully connected to the database.');
  } catch (error) {
    console.error('Error connecting to the database:', error.message);
    process.exit(1);
  }
};

module.exports = connectToDB;
