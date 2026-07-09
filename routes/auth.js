const express = require("express");
const router = express.Router();
const User = require("../models/User");

// Send an already-logged-in user to their dashboard instead of the auth pages
function redirectIfLoggedIn(req, res, next) {
  if (req.session.user) {
    const role = req.session.user.role;
    return res.redirect(role === "admin" || role === "manager" ? "/admin/leaves" : "/leaves");
  }
  next();
}

router.get("/register", redirectIfLoggedIn, (req, res) => {
  res.render("register", { title: "Register" });
});

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, department } = req.body;
    if (!name || !email || !password) {
      req.flash("error", "All fields are required.");
      return res.redirect("/auth/register");
    }
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      req.flash("error", "An account with that email already exists.");
      return res.redirect("/auth/register");
    }
    const user = await User.create({ name, email, password, department });
    req.session.user = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
    };
    req.flash("success", "Account created successfully.");
    res.redirect("/leaves");
  } catch (err) {
    console.error(err);
    req.flash("error", "Registration failed: " + err.message);
    res.redirect("/auth/register");
  }
});

router.get("/login", redirectIfLoggedIn, (req, res) => {
  res.render("login", { title: "Login" });
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || "").toLowerCase() });
    if (!user || !(await user.comparePassword(password))) {
      req.flash("error", "Invalid email or password.");
      return res.redirect("/auth/login");
    }
    req.session.user = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
    };
    if (user.role === "admin" || user.role === "manager") return res.redirect("/admin/leaves");
    res.redirect("/leaves");
  } catch (err) {
    console.error(err);
    req.flash("error", "Login failed: " + err.message);
    res.redirect("/auth/login");
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/auth/login");
  });
});

module.exports = router;
