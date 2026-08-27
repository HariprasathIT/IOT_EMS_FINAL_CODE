const express = require('express');
const {
  login,
  addUser,
  getUsers,
  editUser,
  deleteUser,
} = require('../controllers/authController');

const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const router = express.Router();

/*
========================================
LOGIN
========================================
*/
router.post('/login', login);

router.put('/users/:id', authMiddleware, roleMiddleware(['MASTER']), editUser);

router.delete(
  '/users/:id',
  authMiddleware,
  roleMiddleware(['MASTER']),
  deleteUser
);

/*
========================================
MASTER ONLY - ADD USER
========================================
*/
router.post('/users', authMiddleware, roleMiddleware(['MASTER']), addUser);

/*
========================================
MASTER ONLY - LIST USERS
========================================
*/
router.get('/users', authMiddleware, roleMiddleware(['MASTER']), getUsers);

module.exports = router;
