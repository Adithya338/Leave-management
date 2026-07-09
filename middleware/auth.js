function attachUser(req, res, next) {
  res.locals.currentUser = req.session.user || null;
  res.locals.currentPath = req.path;
  next();
}

function isAuthenticated(req, res, next) {
  if (!req.session.user) {
    req.flash("error", "Please log in to continue.");
    return res.redirect("/auth/login");
  }
  next();
}

// Admin only (e.g. managing employees, deleting records)
function isAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "admin") {
    req.flash("error", "Admin access required.");
    return res.redirect("/admin/leaves");
  }
  next();
}

// Admin OR manager — anyone who can review leave requests
function canReview(req, res, next) {
  const role = req.session.user && req.session.user.role;
  if (role !== "admin" && role !== "manager") {
    req.flash("error", "You are not authorized to review leave requests.");
    return res.redirect("/leaves");
  }
  next();
}

// Employees only (applying for leave). Reviewers get sent to their dashboard.
function isEmployee(req, res, next) {
  if (!req.session.user || req.session.user.role !== "employee") {
    return res.redirect("/admin/leaves");
  }
  next();
}

module.exports = { attachUser, isAuthenticated, isAdmin, canReview, isEmployee };
