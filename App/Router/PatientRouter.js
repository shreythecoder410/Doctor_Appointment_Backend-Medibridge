const express = require('express');
const router = express.Router();
const PatientController= require("../Controller/PatientController");
const patientAuth = require("../Middleware/PatientAuthentication")
const userimage = require("../Helper/user_admin_image");
const { route } = require('./AdminRouter');
router.post('/register',userimage.single('image'),PatientController.register);
router.post('/verify-otp', PatientController.verifyOtp);
router.post('/login', PatientController.login);
router.post('/reset-password-link',PatientController.resetPasswordLink)
router.post('/reset-password/:id/:token',PatientController.confirmPassword);

router.use(patientAuth)
router.get('/profile', PatientController.userProfile);//profile
router.get('/dashboard', PatientController.dashboard);//dashboard
// router.post('/update-name', PatientController.updateName);//update
router.post('/update-password', PatientController.updatePassword);//update password
router.post('/editprofile',userimage.single('image'),PatientController.editprofile);//edit profile
router.post('/delete',PatientController.deleteProfile);//delete profile



// Checking avaibility
router.get('/search',PatientController.search_avalaibilitybyspecialist);
router.get('/getalldocotrs',PatientController.getAllDoctors);
router.get('/available_doctor',PatientController.show_avalaibilitydoctors);

// appointments
router.post('/create_appointments/:id',PatientController.appointment);
router.post('/cancel_appointment/:id',PatientController.cancel_appointment);
router.post('/delete_appointment',PatientController.delete_appointment);
router.get('/all_appointment',PatientController.all_appointments);

module.exports = router;
