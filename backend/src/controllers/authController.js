// ========================================
// FILE: src/controllers/authController.js
// ========================================

const db = require("../config/db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "iot_secret_key";

/*
========================================
LOGIN API
POST /auth/login
========================================
*/
const login = (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      error: "Username and password required",
    });
  }

  const query = `
    SELECT * FROM users
    WHERE username = ?
  `;

  db.get(query, [username], async (err, user) => {
    if (err) {
      console.error("Login DB Error:", err);
      return res.status(500).json({
        error: "Database error",
      });
    }

    if (!user) {
      return res.status(401).json({
        error: "Invalid username",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        error: "Invalid password",
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        role: user.role,
      },
      JWT_SECRET,
      {
        expiresIn: "30d",
      },
    );

    return res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        permissions:
          user.role === "MASTER"
            ? ["ALL"]
            : JSON.parse(user.permissions || "[]"),
      },
    });
  });
};

/*
========================================
ADD USER API
POST /auth/users
MASTER ONLY
========================================
*/
const addUser = async (req, res) => {
  const { username, password, role, permissions } = req.body;

  if (!username || !password || !role) {
    return res.status(400).json({
      error: "Username, password and role required",
    });
  }

  if (!["MASTER", "USER"].includes(role)) {
    return res.status(400).json({
      error: "Invalid role",
    });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  // ✅ MASTER → full access
  const finalPermissions =
    role === "MASTER"
      ? JSON.stringify(["ALL"])
      : JSON.stringify(permissions || []);

  const query = `
    INSERT INTO users (username, password, role, permissions)
    VALUES (?, ?, ?, ?)
  `;

  db.run(
    query,
    [username, hashedPassword, role, finalPermissions],
    function (err) {
      if (err) {
        console.error("Add User Error:", err);

        if (err.message.includes("UNIQUE")) {
          return res.status(400).json({
            error: "Username already exists",
          });
        }

        return res.status(500).json({
          error: "Failed to add user",
        });
      }

      return res.json({
        message: "User added successfully",
        userId: this.lastID,
      });
    },
  );
};

/*
========================================
GET USERS API
GET /auth/users
MASTER ONLY
========================================
*/
const getUsers = (req, res) => {
  const query = `
  SELECT id, username, role, permissions, created_at
  FROM users
  ORDER BY id ASC
`;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error("Get Users Error:", err);
      return res.status(500).json({
        error: "Failed to fetch users",
      });
    }

    return res.json({
      totalUsers: rows.length,
      users: rows,
    });
  });
};

/*
========================================
EDIT USER API
PUT /auth/users/:id
MASTER ONLY
========================================
*/
const editUser = async (req, res) => {
  const { id } = req.params;
  const { username, password, role, permissions } = req.body;

  const loggedInUser = req.user; // from authMiddleware

  // ❗ Prevent MASTER from changing their own role
  if (parseInt(id) === loggedInUser.id && role !== "MASTER") {
    return res.status(403).json({
      error: "You cannot change your own role",
    });
  }

  // Validation
  if (!username || !role) {
    return res.status(400).json({
      error: "Username and role required",
    });
  }

  if (!["MASTER", "USER"].includes(role)) {
    return res.status(400).json({
      error: "Invalid role",
    });
  }

  // ✅ Handle permissions
  const finalPermissions =
    role === "MASTER"
      ? JSON.stringify(["ALL"])
      : JSON.stringify(permissions || []);

  let query;
  let params;

  if (password) {
    const hashedPassword = await bcrypt.hash(password, 10);

    query = `
      UPDATE users
      SET username = ?, password = ?, role = ?, permissions = ?
      WHERE id = ?
    `;

    params = [username, hashedPassword, role, finalPermissions, id];
  } else {
    query = `
      UPDATE users
      SET username = ?, role = ?, permissions = ?
      WHERE id = ?
    `;

    params = [username, role, finalPermissions, id];
  }

  db.run(query, params, function (err) {
    if (err) {
      console.error("Edit User Error:", err);
      return res.status(500).json({
        error: "Failed to update user",
      });
    }

    return res.json({
      message: "User updated successfully",
    });
  });
};

/*
========================================
DELETE USER API
DELETE /auth/users/:id
MASTER ONLY
========================================
*/
const deleteUser = (req, res) => {
  const { id } = req.params;

  // Prevent MASTER deleting self
  if (Number(id) === req.user.id) {
    return res.status(400).json({
      error: "You cannot delete your own account",
    });
  }

  db.run(`DELETE FROM users WHERE id = ?`, [id], function (err) {
    if (err) {
      console.error("Delete User Error:", err);
      return res.status(500).json({
        error: "Failed to delete user",
      });
    }

    return res.json({
      message: "User deleted successfully",
    });
  });
};

module.exports = {
  login,
  addUser,
  getUsers,
  editUser,
  deleteUser,
};
