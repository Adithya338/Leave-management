require("dotenv").config();
const connectDB = require("./config/db");
const User = require("./models/User");
const Leave = require("./models/Leave");
const { workingDays } = require("./utils/leaveDays");

// Helper: build a date N days from today
function daysFromNow(n) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}

// Sample manager (reviews only their own department)
const managers = [
  { name: "Sonia Kapoor", email: "manager.eng@company.com", password: "manager123", department: "Engineering" },
];

// Sample employees
const employees = [
  { name: "Priya Sharma", email: "priya@company.com", password: "priya123", department: "Engineering" },
  { name: "Rahul Verma", email: "rahul@company.com", password: "rahul123", department: "Engineering" },
  { name: "Anjali Rao", email: "anjali@company.com", password: "anjali123", department: "Marketing" },
  { name: "Vikram Singh", email: "vikram@company.com", password: "vikram123", department: "Sales" },
  { name: "Neha Gupta", email: "neha@company.com", password: "neha123", department: "HR" },
];

// Leave requests keyed by employee email.
// status: Pending / Approved / Rejected. For Approved we deduct balance.
const leavePlans = [
  { email: "priya@company.com", leaveType: "Sick", start: -5, end: -4, reason: "Fever and rest", status: "Approved", comment: "Get well soon." },
  { email: "priya@company.com", leaveType: "Casual", start: 10, end: 12, reason: "Family function", status: "Pending" },
  { email: "rahul@company.com", leaveType: "Earned", start: 20, end: 24, reason: "Vacation to Goa", status: "Approved", comment: "Approved. Enjoy!" },
  { email: "rahul@company.com", leaveType: "Casual", start: 3, end: 3, reason: "Personal errand", status: "Rejected", comment: "Team deadline this week." },
  { email: "anjali@company.com", leaveType: "Sick", start: 1, end: 2, reason: "Migraine", status: "Pending" },
  { email: "anjali@company.com", leaveType: "Earned", start: 30, end: 35, reason: "Wedding anniversary trip", status: "Approved", comment: "Have fun." },
  { email: "vikram@company.com", leaveType: "Casual", start: 7, end: 8, reason: "Moving houses", status: "Pending" },
  { email: "vikram@company.com", leaveType: "Unpaid", start: -10, end: -8, reason: "Extended personal leave", status: "Rejected", comment: "Insufficient notice period." },
  { email: "neha@company.com", leaveType: "Sick", start: 2, end: 4, reason: "Surgery recovery", status: "Pending" },
  { email: "neha@company.com", leaveType: "Casual", start: -3, end: -3, reason: "Bank work", status: "Approved", comment: "Ok." },
];

async function run() {
  await connectDB();

  // Ensure an admin exists (reviewer for approved/rejected leaves)
  let admin = await User.findOne({ email: "admin@company.com" });
  if (!admin) {
    admin = await User.create({
      name: "Admin",
      email: "admin@company.com",
      password: "admin123",
      role: "admin",
      department: "Management",
      leaveBalance: 0,
    });
    console.log("Created admin -> admin@company.com / admin123");
  }

  // Wipe previous sample users (employees + managers) + their leaves so this is repeatable
  const sampleEmails = [...employees, ...managers].map((e) => e.email);
  const existingSamples = await User.find({ email: { $in: sampleEmails } });
  const existingIds = existingSamples.map((u) => u._id);
  if (existingIds.length) {
    await Leave.deleteMany({ employee: { $in: existingIds } });
    await User.deleteMany({ _id: { $in: existingIds } });
    console.log("Cleared existing sample users and their leaves.");
  }

  // Create managers (leaveBalance 0 — they review, they don't apply here)
  for (const m of managers) {
    await User.create({ ...m, role: "manager", leaveBalance: 0 });
  }
  console.log(`Created ${managers.length} sample manager(s).`);

  // Create employees
  const emailToUser = {};
  for (const e of employees) {
    const user = await User.create({ ...e, role: "employee" });
    emailToUser[e.email] = user;
  }
  console.log(`Created ${employees.length} sample employees.`);

  // Create leaves
  let count = 0;
  for (const p of leavePlans) {
    const user = emailToUser[p.email];
    const startDate = daysFromNow(p.start);
    const endDate = daysFromNow(p.end);
    const days = Math.max(1, workingDays(startDate, endDate));

    const leaveDoc = {
      employee: user._id,
      leaveType: p.leaveType,
      startDate,
      endDate,
      days,
      reason: p.reason,
      status: p.status,
    };

    if (p.status === "Approved" || p.status === "Rejected") {
      leaveDoc.reviewedBy = admin._id;
      leaveDoc.reviewComment = p.comment || "";
      leaveDoc.reviewedAt = new Date();
    }

    await Leave.create(leaveDoc);

    // Deduct the specific leave type's balance for approved paid leaves
    if (p.status === "Approved" && p.leaveType !== "Unpaid") {
      user.leaveBalances[p.leaveType] -= days;
      await user.save();
    }
    count++;
  }
  console.log(`Created ${count} sample leave requests (Pending / Approved / Rejected).`);

  console.log("\n--- Login credentials ---");
  console.log("ADMIN:    admin@company.com / admin123");
  managers.forEach((m) => console.log(`MANAGER:  ${m.email} / ${m.password}  (${m.department})`));
  employees.forEach((e) => console.log(`EMPLOYEE: ${e.email} / ${e.password}  (${e.department})`));

  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
