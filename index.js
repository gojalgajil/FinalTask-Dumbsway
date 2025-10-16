import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";
import pool from "./db.js"; // koneksi PostgreSQL
// import bcrypt from "bcrypt";
import flash from "express-flash";
import session from "express-session";
import multer from "multer";
import hbs from "hbs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const port = 3000;

// Middleware untuk membaca data dari form & JSON
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Folder statis
app.use(express.static(path.join(__dirname, "src")));

// View engine
app.set("view engine", "hbs");
app.set("views", path.join(__dirname, "src/views"));

hbs.registerHelper('split', function (str) {
  if (!str) return [];
  // Pisahkan berdasarkan enter (\r\n atau \n)
  return str.split(/[\r\n]+|\s{2,}/).map(s => s.trim()).filter(s => s.length > 0);
});

hbs.registerHelper('formatDate', function (date) {
  if (!date) return "";
  const d = new Date(date);
  const options = { year: 'numeric', month: 'short' }; // contoh: "Jan 2023"
  return d.toLocaleDateString('en-US', options);
});

// Kalau end_date kosong/null, tampilkan "Present"
hbs.registerHelper('formatDateRange', function (start, end) {
  const startText = start ? new Date(start).toLocaleDateString('id-ID', { year: 'numeric', month: 'short' }) : "";
  const endText = end ? new Date(end).toLocaleDateString('id-ID', { year: 'numeric', month: 'short' }) : "Present";
  return `${startText} - ${endText}`;
});

hbs.registerHelper('eq', (a, b) => a === b);

app.use(session({
  secret: 'secretkey',
  resave: false,
  saveUninitialized: true,
}));
app.use(flash());

app.use("/js", express.static(path.join(path.resolve(), "src/js")));

// buat upload file
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, './src/assets/uploads')
  },
  filename: function (req, file, cb) {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage: storage })

// ------------------- ROUTES -------------------

app.get("/", async (req, res) => {
  let userData;
  if (req.session.user) {
    const resultUser = await pool.query(
      "SELECT * FROM public.users WHERE email=$1",
      [req.session.user.email]
    );
    userData = resultUser.rows[0];
  }

  // Ambil semua experience dari DB
  let experiences = [];
  try {
    const resultExp = await pool.query("SELECT * FROM experiences ORDER BY start_date DESC");
    experiences = resultExp.rows;
  } catch (err) {
    console.error("Error fetch experiences:", err);
  }

   // Ambil semua projects
  let projects = [];
  try {
    const resultProj = await pool.query("SELECT * FROM projects ORDER BY id DESC");
    projects = resultProj.rows;
  } catch (err) {
    console.error("Error fetch projects:", err);
  }

  res.render("index", { userData, experiences, projects });
});


app.get("/logout", (req,res) => {
  req.session.destroy();
  res.redirect("/");
});


app.post("/experience/add", upload.single("logo"), async (req, res) => {
  try {
    let { position, company, description, start_date, end_date, tech_stack } = req.body;
    const logo = req.file ? req.file.filename : null;

    // ubah string kosong jadi null
    if (!end_date || end_date.trim() === "") {
      end_date = null;
    }

    const result = await pool.query(`
      INSERT INTO experiences (user_id, position, company, description, start_date, end_date, tech_stack, logo)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `, [req.session.user.id, position, company, description, start_date, end_date, tech_stack, logo]);

    res.json({ experience: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add experience" });
  }
});

app.use("/uploads", express.static(path.join(__dirname, "src/assets/uploads")));

app.get("/test-db", async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.send(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send("Koneksi gagal");
  }
});

//UNTUK LOGIN
app.get("/login", (req, res) => {
  res.render("login", { message: req.flash("error") });
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await pool.query(`SELECT * FROM public.users WHERE email=$1`, [email]);

    if (result.rows.length === 0) {
      req.flash("error", "Email tidak ditemukan");
      return res.redirect("/login");
    }

    const user = result.rows[0];

    // Tanpa hash
    if (password !== user.password) {
      req.flash("error", "Password salah");
      return res.redirect("/login");
    }

    // Simpan data user di session
    req.session.user = {
      name: user.name,
      email: user.email,
    };

    res.redirect("/");
  } catch (err) {
    console.error("Error saat login:", err);
    res.status(500).send("Terjadi kesalahan saat login");
  }
});

app.get("/experience", async (req, res) => {
  const experiences = await pool.query(
    "SELECT * FROM experiences WHERE user_id=$1",
    [req.session.user?.id || 1] // bisa diatur default
  );
  res.render("experience", {
    user: req.session.user,
    experiences: experiences.rows
  });
});

app.delete("/experience/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Hapus data berdasarkan ID
    await pool.query("DELETE FROM experiences WHERE id = $1", [id]);

    res.json({ success: true });
  } catch (err) {
    console.error("Error delete experience:", err);
    res.status(500).json({ success: false, error: "Failed to delete experience" });
  }
});

// ===== ROUTES UNTUK PROJECTS =====

// Add Project
app.post("/project/add", upload.single("image"), async (req, res) => {
  try {
    let { projectname, description, techstack, link } = req.body;
    const image = req.file ? req.file.filename : null;

    const result = await pool.query(`
      INSERT INTO projects (user_id, projectname, image, description, techstack, link)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [req.session.user.id, projectname, image, description, techstack, link]);

    res.json({ project: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add project" });
  }
});

// Delete Project
app.delete("/project/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM projects WHERE id = $1", [id]);
    res.json({ success: true });
  } catch (err) {
    console.error("Error delete project:", err);
    res.status(500).json({ success: false, error: "Failed to delete project" });
  }
});


// ------------------- SERVER -------------------
app.listen(port, () => {
  console.log(`✅ Server running at http://localhost:${port}`);
});