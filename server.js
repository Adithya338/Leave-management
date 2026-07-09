require("dotenv").config();
const express = require("express");
const session = require("express-session");
const flash = require("connect-flash");
const methodOverride = require("method-override");
const path = require("path");

const connectDB = require("./config/db");
const { attachUser } = require("./middleware/auth");

const authRoutes = require("./routes/auth");
const leaveRoutes = require("./routes/leave");
const adminRoutes = require("./routes/admin");

const app = express();

const isProduction = process.env.NODE_ENV === "production";

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Trust the reverse proxy (Render, Railway, Heroku, etc.) so secure cookies work
if (isProduction) app.set("trust proxy", 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride("_method"));
app.use(express.static(path.join(__dirname, "public")));

app.use(
  session({
    secret: process.env.SESSION_SECRET || "leave_management_secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 8,
      secure: isProduction,
      httpOnly: true,
    },
  })
);
app.use(flash());
app.use(attachUser);
app.use((req, res, next) => {
  res.locals.messages = { success: req.flash("success"), error: req.flash("error") };
  next();
});

app.get("/", (req, res) => {
  if (!req.session.user) return res.redirect("/auth/login");
  if (req.session.user.role === "admin") return res.redirect("/admin/leaves");
  res.redirect("/leaves");
});

app.use("/auth", authRoutes);
app.use("/leaves", leaveRoutes);
app.use("/admin", adminRoutes);

app.use((req, res) => {
  res.status(404).send("Page not found");
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send("Something went wrong.");
});

const PORT = process.env.PORT || 3000;

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  });
