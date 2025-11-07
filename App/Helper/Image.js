const multer = require("multer");
const path = require("path");
const fs = require("fs");

// File filter
const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname);
  if (['.png', '.jpeg', '.jpg'].includes(extension)) cb(null, true);
  else cb(new Error("Only PNG, JPEG, and JPG are allowed."), false);
};

// Create custom storage engine
const combinedStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    let uploadPath;
    if (file.fieldname === 'profileimage') {
      uploadPath = './uploads/profileimage';
    } else if (file.fieldname === 'degree') {
      uploadPath = './uploads/degree';
    } else {
      return cb(new Error('Unexpected field'), false);
    }

    // Ensure directory exists
    fs.mkdirSync(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },

  filename: (req, file, cb) => {
    let prefix;
    if (file.fieldname === 'profileimage') {
      prefix = 'ProfileImage';
    } else if (file.fieldname === 'degree') {
      prefix = 'DegreeImage';
    } else {
      return cb(new Error('Unexpected field'), false);
    }

    const uniqueName = `${prefix}${Date.now()}__${file.originalname}`;
    cb(null, uniqueName);
  }
});

// Upload handler for both fields
const uploadBoth = multer({ storage: combinedStorage, fileFilter }).fields([
  { name: 'profileimage', maxCount: 1 },
  { name: 'degree', maxCount: 1 }
]);

module.exports = { uploadBoth };
