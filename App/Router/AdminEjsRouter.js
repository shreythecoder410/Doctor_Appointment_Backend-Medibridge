const express = require('express');
const router = express.Router();
const AdminEjsController = require("../Controller/AdminEjsController");
const AdminAuth = require("../Middleware/AdminAuthentication")
const userimage = require("../Helper/user_admin_image");
const { route } = require('./Doctor_Router');
const { refreshAdminToken } = require("../Controller/AuthController");
router.get("/admin/refresh", refreshAdminToken);



router.get('/login', AdminEjsController.loginform);
router.post('/login', AdminEjsController.login);

router.use(AdminAuth)

router.get('/dashboard', AdminEjsController.renderDashboard);
router.get('/account', AdminEjsController.renderAdminProfile);
router.post('/verify-doctor/:id', AdminEjsController.verify_doctor);
router.post('/reject-doctor/:id', AdminEjsController.reject_doctor);

router.get("/patients", AdminEjsController.renderAllPatientsPage);
router.get("/patients/:id", AdminEjsController.renderPatientById);

router.get("/appointments/all", AdminEjsController.renderAllAppointments);
router.get("/appointments/details/:id", AdminEjsController.renderAppointmentDetails);
router.get('/appointments/today', AdminEjsController.renderTodaysAppointments);

router.get("/patients/:id/soft-delete", AdminEjsController.softDeleteUser);
router.get("/patients/:id/hard-delete", AdminEjsController.hardDeleteUser);
router.get("/patients/:id/restore", AdminEjsController.restoreUser);

router.get("/doctors/availability", AdminEjsController.renderDoctorAvailability)

router.get("/doctors", AdminEjsController.renderDoctorsPage);
router.get("/doctors/:id", AdminEjsController.renderDoctorById);
router.post("/doctors/:id/soft-delete", AdminEjsController.softDeleteDoctor);
router.post("/doctors/:id/restore", AdminEjsController.restoreDoctor);
router.post("/doctors/:id/hard-delete", AdminEjsController.hardDeleteDoctor);
router.get("/doctors/:id/appointments", AdminEjsController.renderDoctorAppointments);




router.get("/logout", AdminEjsController.logout);


module.exports = router;