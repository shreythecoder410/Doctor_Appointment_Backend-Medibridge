const express = require("express");
const DoctorRouter= express.Router();
const Image = require("../Helper/Image");
const DoctorController = require("../Controller/DoctorController");
const { uploadBoth } = require("../Helper/Image");
const DoctorAuthentication = require("../Middleware/DoctorAuthentication");

DoctorRouter.post('/emailverification',DoctorController.doctoremailverification);
DoctorRouter.post('/doctor_register',uploadBoth,DoctorController.doctoregister);


DoctorRouter.post('/doctor_login',DoctorController.doctor_login);
DoctorRouter.post('/forgot_password_verification',DoctorController.forgot_password_verification);
DoctorRouter.post('/reset_password',DoctorController.reset_password)

DoctorRouter.use(DoctorAuthentication);
DoctorRouter.get('/doctor_dashboard',DoctorController.doctor_dashboard);//Dashboard
DoctorRouter.post('/doctor_update_password',DoctorController.update_password);//Update
DoctorRouter.post('/editprofile',uploadBoth,DoctorController.editprofile);//edit profile
DoctorRouter.get('/profile',DoctorController.userProfile);//profile
DoctorRouter.post('/delete',DoctorController.deleteProfile);//delete



/***************Doctor avaibility**********************************************/
 DoctorRouter.post('/avaibility',DoctorController.Avaibility_create);
 DoctorRouter.get('/show_avaibility',DoctorController.allcreated_avaibility);
 DoctorRouter.post('/edit_avaibility/:id',DoctorController.Edit_avaibilitybyid);
//  Not testested yet 
 DoctorRouter.post('/delete_available',DoctorController.delete_avaibility);
 DoctorRouter.get('/isavailable/:id',DoctorController.isavailable);

//  Appointment
DoctorRouter.get('/appointments',DoctorController.all_appointments);
DoctorRouter.get('/today_appointment',DoctorController.Todays_appointments);
DoctorRouter.get('/particular_patient_appointment/:id',DoctorController.particular_patient_appointment);

DoctorRouter.post('/appointment_completed/:id',DoctorController.appointment_completed);
DoctorRouter.post('/doctor_confirmation/:id',DoctorController.doctor_confirmation);
DoctorRouter.post('/absent_patient',DoctorController.absent_patient)

module.exports =DoctorRouter;

/*Pending or cancelled if cancelled then pending-confirm-completed*/
 
/*
Admin->Entire process to monitor
and delete doctor and patient

Montoring.
aggregration
which has how many appointments
regular patient to doctor
*/ 