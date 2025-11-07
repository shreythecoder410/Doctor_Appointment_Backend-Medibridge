const express = require("express")
const image = require("../Helper/user_admin_image");
const router = express.Router();
const PatientAuth = require("../Middleware/PatientAuthentication")
const PatientEjsController = require("../Controller/PatientEjsController");



//router.get('/register',UserEjsController.registerform);
router.get('/auth', PatientEjsController.authForm);

router.post('/register',image.single('image'),PatientEjsController.register);

router.get('/verify-otp',PatientEjsController.otpcheck);
router.post('/verify-otp',PatientEjsController.verifyotp);

//router.get('/login',PatientEjsController.loginform);
router.post('/login',PatientEjsController.login)
router.get('/forgetpasswordlink',PatientEjsController.forgotpasswordlinkPage);
router.post('/forgetpasswordlink',PatientEjsController.forgotpasswordlink);
router.get('/account/reset-password-confirm/:id/:token',PatientEjsController.resetPasswordform);
router.post('/account/reset-password-confirm/:id/:token',PatientEjsController.resetPassword);

router.use(PatientAuth)

router.get('/home',PatientEjsController.homepage)
router.get('/profile',PatientEjsController.profilepage)
router.post('/edit-profile',image.single('image'),PatientEjsController.editprofile)
router.get('/logout',PatientEjsController.logout);


router.get('/update-password',PatientEjsController.updatepasswordform)
router.post('/update-password',PatientEjsController.updatepassword)



//Doctor Page 
router.get("/doctors", PatientEjsController.renderAllDoctors);
router.get("/doctor/:id", PatientEjsController.renderDoctorDetails);
router.get('/doctors/available', PatientEjsController.renderAvailableDoctors);

router.get("/appointments/all", PatientEjsController.all_appointments);
router.get("/appointments/:id", PatientEjsController.bookAppointmentForm);
router.post("/appointments/:id", PatientEjsController.appointment);
router.post('/appointments/cancel/:id', PatientEjsController.cancel_appointment);
router.post('/appointments/delete/:id', PatientEjsController.delete_appointment);






//About Page
router.get('/about',PatientEjsController.aboutpage)

//Treatment Page
router.get('/treatment',PatientEjsController.treatmentpage)
router.get('/service',PatientEjsController.servicepage)

router.get('/contact',PatientEjsController.contactpage)

router.get('/test-flash', (req, res) => {
  req.flash('success', 'Flash is working!');
  console.log(" Flash set, redirecting...");
  res.redirect('/patient/auth');
});


module.exports = router;