const express = require('express');
const router = express.Router();
const { getNotices, createNotice, deleteNotice } = require('../controllers/noticeController');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, getNotices);
router.post('/', authenticate, createNotice);
router.delete('/:id', authenticate, deleteNotice);

module.exports = router;
