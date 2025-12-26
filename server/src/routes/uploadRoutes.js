const multer = require('multer');
const upload = multer({ dest: 'temp_chunks/' });

const express = require('express');
const router = express.Router();
const uploadController = require('../controllers/uploadController');
router.post('/finalize', uploadController.finalizeUpload);
// POST /upload/init -> Handshake
router.post('/init', uploadController.initUpload);

router.post('/chunk', upload.single('chunk'), uploadController.uploadChunk);

module.exports = router;