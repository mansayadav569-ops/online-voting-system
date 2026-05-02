console.log("NEW SERVER CODE RUNNING ✅");
const express = require("express");
const mysql = require("mysql2");
const bodyParser = require("body-parser");
const path = require("path"); // <-- ADD THIS LINE AT THE TOP
const session = require("express-session");

const app = express();

app.use(express.static("public"));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json()); // optional, for /vote JSON requests
app.use(session({
    secret: "voting-secret-key",  // random key
    resave: false,
    saveUninitialized: true
}));

// MySQL Connection
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "Laddu@114",
  database: "voting_system"
});

db.connect((err) => {
  if (err) {
    console.log("Database connection failed ❌");
  } else {
    console.log("Connected to MySQL ✅");
  }
});

// Registration Route
app.post("/register", (req, res) => {
  const { name, email, password } = req.body;

  const sql = "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)";
  db.query(sql, [name, email.trim().toLowerCase(), password, "voter"], (err, result) => {
    if (err) {
      console.log(err);
      res.send("Error registering user ❌");
    } else {
      res.send("Registration Successful ✅");
    }
  });
})

// login

app.post("/login", (req, res) => {
console.log("THIS IS NEW LOGIN CODE");
  const { email, password } = req.body;

  const sql = "SELECT * FROM users WHERE email = ?";
  
  db.query(sql, [email], (err, results) => {

    if (err) return res.send("Login error ❌");

    if (results.length === 0) {
      return res.send("User Not Found ❌");
    }

    const user = results[0];

    if (user.password !== password) {
      return res.send("Wrong Password ❌");
    }

    // ✅ store session HERE
    req.session.user = {
      id: user.id,
      role: user.role,
      name: user.name
    };

    // ✅ redirect
    if (user.role === "admin") {
      res.redirect("/admin.html");
    } else {
      res.redirect("/vote.html");
    }

  });

});
// 🔒 Protect Vote Page
app.get("/vote.html", (req, res) => {
    if (!req.session.user || req.session.user.role !== "voter") {
        return res.redirect("/login.html");
    }
    res.sendFile(path.join(__dirname, "public/vote.html"));
});

// 🔒 Protect Admin Page
app.get("/admin.html", (req, res) => {
    if (!req.session.user || req.session.user.role !== "admin") {
        return res.redirect("/login.html");
    }
    res.sendFile(path.join(__dirname, "public/admin.html"));
});
// Get all running elections
app.get("/elections", (req, res) => {
  const sql = "SELECT * FROM elections WHERE status='running'"; // select only elections that are running
  db.query(sql, (err, results) => {                          // run the query
    if (err) throw err;                                      // if error, stop and show
    res.json(results);                                       // send elections back to frontend as JSON
  });
});
// Get candidates for an election
app.get("/candidates/:election_id", (req, res) => {
  const election_id = req.params.election_id;             // get election id from URL
  const sql = "SELECT * FROM candidates WHERE election_id=?";  // SQL to get candidates for this election
  db.query(sql, [election_id], (err, results) => {       // run query with the election_id
    if (err) throw err;                                   // if error, stop
    res.json(results);                                    // send candidate list to frontend
  });
});
app.get("/results", (req, res) => {
  const sql = `
    SELECT candidates.name, COUNT(votes.id) AS count
    FROM candidates
    LEFT JOIN votes ON candidates.id = votes.candidate_id
    GROUP BY candidates.id
  `;

  db.query(sql, (err, results) => {
    if (err) {
      res.json([]);
    } else {
      res.json(results);
    }
  });
});

app.post("/vote", (req, res) => {

  const user_id = req.session.user?.id;
  const { candidate_id } = req.body;

  if (!user_id) {
    return res.send("Please login first ❌");
  }

  const check = "SELECT * FROM votes WHERE user_id=?";
  db.query(check, [user_id], (err, result) => {

    if (err) throw err;

    if (result.length > 0) {
      return res.send("You already voted ❌");
    }

    const sql = "INSERT INTO votes (user_id, candidate_id) VALUES (?, ?)";
    db.query(sql, [user_id, candidate_id], (err) => {

      if (err) throw err;

      const update = "UPDATE candidates SET votes = votes + 1 WHERE id = ?";
      db.query(update, [candidate_id], (err) => {

        if (err) throw err;

        res.send("Vote cast successfully ✅");

      });

    });

  });

});

// Add Election Route
app.post("/add-election", (req, res) => {
    const { title, status } = req.body;

    const sql = "INSERT INTO elections (title, status) VALUES (?, ?)";
    db.query(sql, [title, status], (err, result) => {
        if (err) {
            console.log(err);
            return res.send("Error creating election ❌");
        }
        res.send("Election created successfully ✅");
    });
});
app.post("/close-election", (req, res) => {
    const { election_id } = req.body;

    const sql = "UPDATE elections SET status='closed' WHERE id=?";
    db.query(sql, [election_id], (err, result) => {
        if (err) {
            console.log(err);
            return res.send("Error closing election ❌");
        }
        res.send("Election closed successfully ✅");
    });
});
app.get("/all-elections", (req, res) => {
    const sql = "SELECT * FROM elections";
    db.query(sql, (err, results) => {
        if (err) throw err;
        res.json(results);
    });
});
app.post("/add-candidate", (req, res) => {
    const { name, election_id } = req.body;

    const sql = "INSERT INTO candidates (name, election_id) VALUES (?, ?)";
    db.query(sql, [name, election_id], (err, result) => {
        if (err) {
            console.log(err);
            return res.send("Error adding candidate ❌");
        }
        res.send("Candidate added successfully ✅");
    });
});

app.listen(3000, "0.0.0.0", () => {
  console.log("Server running");
});

