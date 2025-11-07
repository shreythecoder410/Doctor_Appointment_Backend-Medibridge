const express = require("express");
const DoctorRouter= express.Router();
const Image = require("../Helper/Image");
const DoctorEjsController = require("../Controller/DoctorEjsController");
const { uploadBoth } = require("../Helper/Image");
const DoctorAuthentication = require("../Middleware/DoctorAuthentication");

const { refreshDoctorToken } = require("../Controller/AuthController");
DoctorRouter.get("/doctor/refresh", refreshDoctorToken);


DoctorRouter.get('/verify-email',DoctorEjsController.emailverificationform);
DoctorRouter.post('/verify-email',DoctorEjsController.doctoremailverification);
DoctorRouter.get('/register',DoctorEjsController.registerform)
DoctorRouter.post('/register',uploadBoth,DoctorEjsController.doctoregister);
DoctorRouter.get('/approval-pending', DoctorEjsController.approvalPendingPage);


DoctorRouter.get('/forgot-password',DoctorEjsController.forget_passwordform);
DoctorRouter.post('/forgot-password',DoctorEjsController.forget_password)
DoctorRouter.get('/verify-reset-otp', DoctorEjsController.verify_reset_otp_form);
DoctorRouter.post('/verify-reset-otp', DoctorEjsController.verify_reset_otp);
DoctorRouter.get('/reset-password',DoctorEjsController.reset_passwordform);
DoctorRouter.post('/reset-password',DoctorEjsController.reset_password);

DoctorRouter.get('/login',DoctorEjsController.loginform);
DoctorRouter.post('/login',DoctorEjsController.login);

DoctorRouter.get('/resend-otp',DoctorEjsController.resendotpform)
DoctorRouter.post('/resend-otp',DoctorEjsController.resendotp)


DoctorRouter.use(DoctorAuthentication)

DoctorRouter.get('/home',DoctorEjsController.home);
DoctorRouter.get('/about',DoctorEjsController.aboutpage)
DoctorRouter.get('/treatment',DoctorEjsController.treatmentpage)
DoctorRouter.get('/service',DoctorEjsController.servicepage)
DoctorRouter.get('/contact',DoctorEjsController.contactpage)
DoctorRouter.get('/all-doctors',DoctorEjsController.renderAllDoctors)

DoctorRouter.get('/availability-create',DoctorEjsController.renderAvailabilityForm);
DoctorRouter.post('/availability-create',DoctorEjsController.createAvailability);
DoctorRouter.get('/availability-list', DoctorEjsController.listAvailabilities);
DoctorRouter.post("/availability/update/:id", DoctorEjsController.updateAvailability);
DoctorRouter.get('/availability/delete/:id', DoctorEjsController.delete_availability);
DoctorRouter.post('/availability/status/:id', DoctorEjsController.setAvailabilityStatus);


DoctorRouter.get('/appointments/all', DoctorEjsController.renderAllAppointments);
DoctorRouter.get('/appointments/todays',DoctorEjsController.renderTodaysAppointments);
DoctorRouter.get("/appointments/patient/:id",DoctorEjsController.particular_patient_appointment_modal);



// Doctor actions
DoctorRouter.get('/appointments/confirm/:id', DoctorEjsController.confirmAppointmentEJS);
DoctorRouter.get('/appointments/mark-absent', DoctorEjsController.markAbsentAppointments);
DoctorRouter.get('/appointments/complete/:id', DoctorEjsController.completeAppointmentEJS);




DoctorRouter.get('/logout',DoctorEjsController.logout);

DoctorRouter.get('/update-password',DoctorEjsController.updatepasswordform);
DoctorRouter.post('/update-password',DoctorEjsController.updatepassword);
DoctorRouter.get('/profile',DoctorEjsController.profilePage);
DoctorRouter.post('/edit-profile',uploadBoth,DoctorEjsController.editprofile);
module.exports =DoctorRouter;