const joi = require("joi");
const validatedoctorform =joi.object({
name:joi.string().min(3).max(30).required(),
email:joi.string().pattern(/^[^@]+@([a-z]+\.)+[a-z]{2,}$/, 'custom email domain').required(),
phone:joi.string().pattern(/^[8976][0-9]{9}$/, 'valid phone number').required(),
password:joi.string().required(),
profileimage:joi.string(),
city:joi.string().required(),
address:joi.string().max(50).required(),
specialization:joi.array().items(
    joi.string().valid('Cardiologists','Dermatologist', 'ENT',
         'Neurologist', 'General Physician', 'Pediatrician', 
         'Orthopedics', 'Psychiatrist')).required(),

board:joi.array().items(
    joi.string().valid('National Medical Commission (NMC)','Medical Assessment and Rating Board (MARB)','Ethics and Medical Registration Board (EMRB)','Under-Graduate Medical Education Board (UGMEB)','Under-Graduate Medical Education Board (UGMEB)',
        ' West Bengal Medical Council (WBMC)')
).required(),

degree:joi.string().required(),
experience: joi.number().integer().min(0).required()


});
module.exports = validatedoctorform