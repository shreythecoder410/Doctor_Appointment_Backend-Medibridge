const express = require('express');
const router = express.Router();
const AdminController = require("../Controller/AdminController");
const AdminAuth =require("../Middleware/AdminAuthentication")
const userimage = require("../Helper/user_admin_image");
const { route } = require('./Doctor_Router');


// Public routes
router.post('/login', AdminController.login);
router.post('/reset-password-link', AdminController.resetPasswordLink);
router.post('/reset-password/:id/:token', AdminController.confirmPassword);

// Authenticated admin routes
router.use(AdminAuth);
router.get('/profile', AdminController.userProfile);
router.post('/update-password', AdminController.updatePassword);
router.post('/edit', AdminController.editprofile);
// router.get('/dashboard', AdminController.getAllPatients);
// router.delete('/delete-patient/:id', AdminController.deletePatient);

// Doctor-related routes
router.get('/getalldoctors', AdminController.getAllDoctors);
router.post('/getdoctor/:id', AdminController.getdoctorbyid);
router.post('/verify_doctor/:id', AdminController.verify_doctor);
router.get('/all-doctor-availability', AdminController.getAllDoctorAvailability);

// Appointment monitoring routes
router.get('/all-doctor-appointments', AdminController.getAllDoctorAppointments);
router.get('/todays-appointments', AdminController.getTodaysAppointments);
router.get('/appointment-details/:id', AdminController.getAppointmentDetails);

router.get('/appointment/:id/confirm', AdminController.confirmAppointment);   // Confirm
router.get('/appointment/:id/complete', AdminController.completeAppointment); // Complete
router.get('/appointments/auto-cancel', AdminController.markOldAbsentAppointments); // Auto-cancel old



// Patient-related routes
router.post('/getallpatient', AdminController.getAllPatients);
router.post('/getAllPatientsbyid/:id', AdminController.getAllPatientsbyid);

module.exports =router;
