require("dotenv").config();
const connectDB = require("./config/db");
const User = require("./models/User");

async function seed() {
  await connectDB();

  const existing = await User.findOne({ email: "admin@company.com" });
  if (existing) {
    console.log("Admin already exists: admin@company.com");
  } else {
    await User.create({
      name: "Admin",
      email: "admin@company.com",
      password: "admin123",
      role: "admin",
      department: "Management",
      leaveBalance: 0,
    });
    console.log("Created admin -> email: admin@company.com / password: admin123");
  }

  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
