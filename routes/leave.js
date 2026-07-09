const express = require("express");
const router = express.Router();
const Leave = require("../models/Leave");
const User = require("../models/User");
const { isAuthenticated, isEmployee } = require("../middleware/auth");
const { workingDays } = require("../utils/leaveDays");

// Calendar span (used only to validate end >= start)
function calendarDays(start, end) {
  const ms = new Date(end) - new Date(start);
  return Math.floor(ms / (1000 * 60 * 60 * 24)) + 1;
}

// Returns an overlapping leave (Pending or Approved) for this employee, or null.
// excludeId lets an edit skip the record being edited.
async function findOverlap(employeeId, startDate, endDate, excludeId = null) {
  const query = {
    employee: employeeId,
    status: { $in: ["Pending", "Approved"] },
    // Two ranges overlap when existing.start <= new.end AND existing.end >= new.start
    startDate: { $lte: new Date(endDate) },
    endDate: { $gte: new Date(startDate) },
  };
  if (excludeId) query._id = { $ne: excludeId };
  return Leave.findOne(query);
}

// LIST - employee's own leaves
router.get("/", isAuthenticated, isEmployee, async (req, res) => {
  const leaves = await Leave.find({ employee: req.session.user.id }).sort({ createdAt: -1 });
  const user = await User.findById(req.session.user.id).select("leaveBalances");
  const balances = user ? user.leaveBalances : { Sick: 0, Casual: 0, Earned: 0 };
  const stats = {
    balances,
    pending: leaves.filter((l) => l.status === "Pending").length,
    approved: leaves.filter((l) => l.status === "Approved").length,
    rejected: leaves.filter((l) => l.status === "Rejected").length,
  };
  res.render("employee/dashboard", { title: "My Leaves", leaves, stats });
});

// CREATE - form
router.get("/new", isAuthenticated, isEmployee, async (req, res) => {
  const user = await User.findById(req.session.user.id).select("leaveBalances");
  res.render("employee/new", {
    title: "Apply for Leave",
    balances: user ? user.leaveBalances : { Sick: 0, Casual: 0, Earned: 0 },
  });
});

// CREATE - submit
router.post("/", isAuthenticated, isEmployee, async (req, res) => {
  try {
    const { leaveType, startDate, endDate, reason } = req.body;
    if (!leaveType || !startDate || !endDate || !reason) {
      req.flash("error", "All fields are required.");
      return res.redirect("/leaves/new");
    }
    if (calendarDays(startDate, endDate) <= 0) {
      req.flash("error", "End date must be on or after start date.");
      return res.redirect("/leaves/new");
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (new Date(startDate) < today) {
      req.flash("error", "Start date cannot be in the past.");
      return res.redirect("/leaves/new");
    }
    const days = workingDays(startDate, endDate);
    if (days <= 0) {
      req.flash("error", "Selected range has no working days (only weekends/holidays).");
      return res.redirect("/leaves/new");
    }
    const overlap = await findOverlap(req.session.user.id, startDate, endDate);
    if (overlap) {
      req.flash(
        "error",
        `This overlaps an existing ${overlap.status.toLowerCase()} leave (${overlap.startDate.toDateString()} to ${overlap.endDate.toDateString()}).`
      );
      return res.redirect("/leaves/new");
    }
    await Leave.create({
      employee: req.session.user.id,
      leaveType,
      startDate,
      endDate,
      days,
      reason,
    });
    req.flash("success", "Leave request submitted.");
    res.redirect("/leaves");
  } catch (err) {
    console.error(err);
    req.flash("error", "Failed to submit leave: " + err.message);
    res.redirect("/leaves/new");
  }
});

// EDIT - form (only own, only pending)
router.get("/:id/edit", isAuthenticated, isEmployee, async (req, res) => {
  const leave = await Leave.findOne({ _id: req.params.id, employee: req.session.user.id });
  if (!leave) {
    req.flash("error", "Leave request not found.");
    return res.redirect("/leaves");
  }
  if (leave.status !== "Pending") {
    req.flash("error", "Only pending requests can be edited.");
    return res.redirect("/leaves");
  }
  res.render("employee/edit", { title: "Edit Leave Request", leave });
});

// UPDATE
router.put("/:id", isAuthenticated, isEmployee, async (req, res) => {
  try {
    const leave = await Leave.findOne({ _id: req.params.id, employee: req.session.user.id });
    if (!leave) {
      req.flash("error", "Leave request not found.");
      return res.redirect("/leaves");
    }
    if (leave.status !== "Pending") {
      req.flash("error", "Only pending requests can be edited.");
      return res.redirect("/leaves");
    }
    const { leaveType, startDate, endDate, reason } = req.body;
    if (calendarDays(startDate, endDate) <= 0) {
      req.flash("error", "End date must be on or after start date.");
      return res.redirect(`/leaves/${req.params.id}/edit`);
    }
    const days = workingDays(startDate, endDate);
    if (days <= 0) {
      req.flash("error", "Selected range has no working days (only weekends/holidays).");
      return res.redirect(`/leaves/${req.params.id}/edit`);
    }
    const overlap = await findOverlap(req.session.user.id, startDate, endDate, leave._id);
    if (overlap) {
      req.flash(
        "error",
        `This overlaps an existing ${overlap.status.toLowerCase()} leave (${overlap.startDate.toDateString()} to ${overlap.endDate.toDateString()}).`
      );
      return res.redirect(`/leaves/${req.params.id}/edit`);
    }
    leave.leaveType = leaveType;
    leave.startDate = startDate;
    leave.endDate = endDate;
    leave.days = days;
    leave.reason = reason;
    await leave.save();
    req.flash("success", "Leave request updated.");
    res.redirect("/leaves");
  } catch (err) {
    console.error(err);
    req.flash("error", "Failed to update leave: " + err.message);
    res.redirect("/leaves");
  }
});

// DELETE - cancel (only own, only pending)
router.delete("/:id", isAuthenticated, isEmployee, async (req, res) => {
  const leave = await Leave.findOne({ _id: req.params.id, employee: req.session.user.id });
  if (!leave) {
    req.flash("error", "Leave request not found.");
    return res.redirect("/leaves");
  }
  if (leave.status !== "Pending") {
    req.flash("error", "Only pending requests can be cancelled.");
    return res.redirect("/leaves");
  }
  await Leave.deleteOne({ _id: leave._id });
  req.flash("success", "Leave request cancelled.");
  res.redirect("/leaves");
});

module.exports = router;
