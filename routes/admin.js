const express = require("express");
const router = express.Router();
const Leave = require("../models/Leave");
const User = require("../models/User");
const { isAuthenticated, isAdmin, canReview } = require("../middleware/auth");

// Build the base query for which leaves a reviewer may see.
// Admin -> all leaves. Manager -> only employees in their own department.
async function scopedLeaveFilter(sessionUser) {
  if (sessionUser.role === "admin") return {};
  const deptEmployees = await User.find({
    department: sessionUser.department,
    role: "employee",
  }).select("_id");
  return { employee: { $in: deptEmployees.map((e) => e._id) } };
}

// Confirm a reviewer is allowed to act on a specific leave.
function canActOnLeave(sessionUser, leave) {
  if (sessionUser.role === "admin") return true;
  // manager: leave's employee must be in the same department
  return leave.employee && leave.employee.department === sessionUser.department;
}

// LIST leave requests (scoped by role), optional status filter
router.get("/leaves", isAuthenticated, canReview, async (req, res) => {
  const { status } = req.query;
  const base = await scopedLeaveFilter(req.session.user);
  const filter = status && status !== "All" ? { ...base, status } : base;

  const leaves = await Leave.find(filter)
    .populate("employee", "name email department")
    .sort({ createdAt: -1 });

  // Stats scoped the same way
  const [total, pending, approved, rejected] = await Promise.all([
    Leave.countDocuments(base),
    Leave.countDocuments({ ...base, status: "Pending" }),
    Leave.countDocuments({ ...base, status: "Approved" }),
    Leave.countDocuments({ ...base, status: "Rejected" }),
  ]);

  const employeeQuery =
    req.session.user.role === "admin"
      ? { role: "employee" }
      : { role: "employee", department: req.session.user.department };
  const employeeCount = await User.countDocuments(employeeQuery);

  res.render("admin/dashboard", {
    title: "Manage Leave Requests",
    leaves,
    statusFilter: status || "All",
    stats: { total, pending, approved, rejected, employeeCount },
    scopeLabel:
      req.session.user.role === "manager"
        ? `${req.session.user.department} department`
        : "All departments",
  });
});

// APPROVE
router.put("/leaves/:id/approve", isAuthenticated, canReview, async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id).populate("employee");
    if (!leave) {
      req.flash("error", "Leave request not found.");
      return res.redirect("/admin/leaves");
    }
    if (!canActOnLeave(req.session.user, leave)) {
      req.flash("error", "You can only review requests from your own department.");
      return res.redirect("/admin/leaves");
    }
    if (leave.status !== "Pending") {
      req.flash("error", "Only pending requests can be reviewed.");
      return res.redirect("/admin/leaves");
    }
    // Unpaid leave has no quota; paid types must have enough balance
    if (leave.leaveType !== "Unpaid") {
      const available = leave.employee.leaveBalances[leave.leaveType] || 0;
      if (available < leave.days) {
        req.flash("error", `${leave.employee.name} has only ${available} ${leave.leaveType} day(s) left (needs ${leave.days}).`);
        return res.redirect("/admin/leaves");
      }
    }
    leave.status = "Approved";
    leave.reviewedBy = req.session.user.id;
    leave.reviewComment = req.body.comment || "";
    leave.reviewedAt = new Date();
    await leave.save();

    if (leave.leaveType !== "Unpaid") {
      await User.findByIdAndUpdate(leave.employee._id, {
        $inc: { [`leaveBalances.${leave.leaveType}`]: -leave.days },
      });
    }

    req.flash("success", "Leave request approved.");
    res.redirect("/admin/leaves");
  } catch (err) {
    console.error(err);
    req.flash("error", "Failed to approve leave: " + err.message);
    res.redirect("/admin/leaves");
  }
});

// REJECT
router.put("/leaves/:id/reject", isAuthenticated, canReview, async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id).populate("employee");
    if (!leave) {
      req.flash("error", "Leave request not found.");
      return res.redirect("/admin/leaves");
    }
    if (!canActOnLeave(req.session.user, leave)) {
      req.flash("error", "You can only review requests from your own department.");
      return res.redirect("/admin/leaves");
    }
    if (leave.status !== "Pending") {
      req.flash("error", "Only pending requests can be reviewed.");
      return res.redirect("/admin/leaves");
    }
    leave.status = "Rejected";
    leave.reviewedBy = req.session.user.id;
    leave.reviewComment = req.body.comment || "";
    leave.reviewedAt = new Date();
    await leave.save();
    req.flash("success", "Leave request rejected.");
    res.redirect("/admin/leaves");
  } catch (err) {
    console.error(err);
    req.flash("error", "Failed to reject leave: " + err.message);
    res.redirect("/admin/leaves");
  }
});

// DELETE any leave record (ADMIN ONLY — tiered permission)
router.delete("/leaves/:id", isAuthenticated, isAdmin, async (req, res) => {
  await Leave.findByIdAndDelete(req.params.id);
  req.flash("success", "Leave request deleted.");
  res.redirect("/admin/leaves");
});

// ANALYTICS dashboard (scoped by role)
router.get("/analytics", isAuthenticated, canReview, async (req, res) => {
  const base = await scopedLeaveFilter(req.session.user);
  const leaves = await Leave.find(base).populate("employee", "department");

  const byStatus = { Pending: 0, Approved: 0, Rejected: 0 };
  const byType = { Sick: 0, Casual: 0, Earned: 0, Unpaid: 0 };
  const byDept = {};
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const byMonth = new Array(12).fill(0);

  leaves.forEach((l) => {
    if (byStatus[l.status] !== undefined) byStatus[l.status]++;
    if (byType[l.leaveType] !== undefined) byType[l.leaveType]++;
    const dept = l.employee ? l.employee.department : "Unknown";
    byDept[dept] = (byDept[dept] || 0) + 1;
    byMonth[new Date(l.startDate).getMonth()]++;
  });

  res.render("admin/analytics", {
    title: "Analytics",
    scopeLabel:
      req.session.user.role === "manager"
        ? `${req.session.user.department} department`
        : "All departments",
    charts: {
      byStatus,
      byType,
      byMonth: { labels: months, data: byMonth },
      byDept: { labels: Object.keys(byDept), data: Object.values(byDept) },
    },
    totalLeaves: leaves.length,
  });
});

// Employees list (scoped: admin -> all, manager -> own department)
router.get("/employees", isAuthenticated, canReview, async (req, res) => {
  const query =
    req.session.user.role === "admin"
      ? { role: "employee" }
      : { role: "employee", department: req.session.user.department };
  const employees = await User.find(query).sort({ name: 1 });
  res.render("admin/employees", { title: "Employees", employees });
});

module.exports = router;
